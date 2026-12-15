import { PDFDocument, degrees, StandardFonts, rgb } from 'pdf-lib';
import type { VaultEntry, CustomCategory } from '@/lib/types';
import { extraEntryRows, type FieldDefLike } from '@/lib/entryFields';
// v2.3.0: fieldDefsFor (opsional) memberi definisi field per kategori (hasil getFieldsForCat) agar field kustom ikut tercetak berlabel benar.
// v2.3.3: excludeSecrets = PDF tanpa field rahasia (password, PIN/CVV/nomor kartu, seed phrase, kode cadangan, dst.). PDF tidak
// terenkripsi (pdf-lib tidak mendukung enkripsi), jadi ini satu-satunya cara membuat berkas yang aman bila bocor.
interface ExportPdfOptions { vault:VaultEntry[]; customCats:CustomCategory[]; appVersion:string; fieldDefsFor?:(cat:string)=>FieldDefLike[]; excludeSecrets?:boolean; }
const PW=595,PH=842,M=50,LH=15,CW=PW-M*2;
const CAT:Record<string,string>={sosmed:'Sosmed',email:'Email',bank:'Bank',game:'Game',crypto:'Crypto',kartu:'Kartu',wifi:'Wi-Fi',lainnya:'Lainnya',note:'Catatan'};
function cl(id:string,cc:CustomCategory[]){return cc.find(c=>c.id===id)?.label??CAT[id]??id;}
/**
 * v2.3.0: diekspor agar bisa diuji. Pasangan [label, nilai, mono] yang dicetak untuk satu entri.
 * Menambahkan yang sebelumnya TIDAK ikut backup PDF: No. Rekening, Verifikasi 2 Langkah (email), alamat per jaringan
 * (crypto), dan field kustom. Catatan dicetak UTUH (dulu dipotong diam-diam di 200 karakter).
 */
export function entryPdfPairs(e:VaultEntry,defs:FieldDefLike[]=[],excludeSecrets=false):[string,string,boolean][]{
  const p:[string,string,boolean][]=[];
  // v2.3.3: argumen ke-4 = field rahasia; dilewati bila excludeSecrets. (mono hanya soal font, bukan kerahasiaan.)
  const add=(l:string,v:string|undefined,mono:boolean,secret=false)=>{if(v&&!(secret&&excludeSecrets))p.push([l,v,mono]);};
  add('Username',e.user,false);add('No. Rekening',e.bankAccountNo,true);
  add('Email',e.emailAddr,false);
  add('Password',e.pass,true,true);add('URL',e.url,false);
  add('Catatan',e.note,false);add('SSID',e.wifiSSID,false);
  add('WiFi Pass',e.wifiPass,true,true);add('No. Kartu',e.cardNo,true,true);
  add('Pemegang',e.cardHolder,false);add('Exp.',e.cardExpiry,false);
  add('CVV',e.cardCVV,true,true);add('Wallet',e.walletAddr,true);
  add('Network',e.network,false);add('Wallet PW',e.walletPw,true,true);
  if(e.seedPhrase?.length)add('Seed',e.seedPhrase.join(' '),true,true);
  for(const r of extraEntryRows(e,defs))add(r.label,r.value,r.mono||r.sensitive,r.sensitive);
  return p;
}
export async function exportVaultPdf({vault,customCats,appVersion,fieldDefsFor,excludeSecrets=false}:ExportPdfOptions):Promise<void>{
  const doc=await PDFDocument.create();
  const fB=await doc.embedFont(StandardFonts.HelveticaBold);
  const fR=await doc.embedFont(StandardFonts.Helvetica);
  const fM=await doc.embedFont(StandardFonts.Courier);
  // v2.3.0: font standar pdf-lib hanya mengenal WinAnsi dan MELEMPAR galat untuk baris baru, tab, emoji, atau aksara non-Latin
  // (mis. catatan multibaris atau nama berhuruf Arab) — satu entri saja cukup menggagalkan SELURUH ekspor. Semua teks
  // pengguna dibersihkan dulu: pemisah baris/tab → spasi, karakter di luar WinAnsi → "?".
  const okCode=new Set(fR.getCharacterSet());
  const safe=(t:string):string=>Array.from(t.replace(/\s*[\r\n]+\s*/g,'  ').replace(/\t/g,' ')).map(ch=>okCode.has(ch.codePointAt(0)??63)?ch:'?').join('');
  const C={gold:rgb(.94,.65,0),dark:rgb(.07,.08,.1),text:rgb(.1,.1,.15),muted:rgb(.45,.45,.55),white:rgb(1,1,1),bg:rgb(.97,.97,.98),line:rgb(.88,.88,.92)};
  let pg=doc.addPage([PW,PH]),y=PH-M;
  const wm=(p:ReturnType<typeof doc.addPage>)=>p.drawText('AURUM VAULT — DOKUMEN SENSITIF',{x:80,y:PH/2-10,size:22,font:fB,color:rgb(.85,.85,.88),opacity:.1,rotate:degrees(45)});
  const ft=(p:ReturnType<typeof doc.addPage>,n:number,t:number)=>{
    p.drawLine({start:{x:M,y:32},end:{x:PW-M,y:32},thickness:.4,color:C.line});
    p.drawText(`Aurum Vault v${appVersion}  •  Hal ${n}/${t}  •  ${new Date().toLocaleDateString('id-ID')}`,{x:M,y:20,size:7.5,font:fR,color:C.muted});
  };
  const np=()=>{pg=doc.addPage([PW,PH]);y=PH-M;pg.drawRectangle({x:0,y:0,width:PW,height:PH,color:C.bg});};
  const en=(n:number)=>{if(y-n<50)np();};
  // Pecah value jadi beberapa baris berdasarkan lebar sesungguhnya (bukan
  // dipotong "…") — sebelumnya val>90 karakter dipotong diam-diam, artinya
  // seed phrase / wallet address / password panjang bisa hilang sebagian
  // dari backup PDF tanpa peringatan apa pun ke pengguna.
  const valW=CW-75;
  const wrapText=(text:string,font:typeof fR,size:number):string[]=>{
    if(font.widthOfTextAtSize(text,size)<=valW)return[text];
    const out:string[]=[];let line='';
    // Untuk field mono (password/kunci/seed) tanpa spasi wajar untuk di-wrap
    // kata-per-kata, pecah per karakter agar tetap termuat penuh di kolom.
    const units=text.includes(' ')?text.split(' '):text.split('');
    const sep=text.includes(' ')?' ':'';
    for(const u of units){
      const cand=line?line+sep+u:u;
      if(font.widthOfTextAtSize(cand,size)>valW&&line){out.push(line);line=u;}
      else line=cand;
    }
    if(line)out.push(line);
    return out;
  };
  // Cover
  pg.drawRectangle({x:0,y:0,width:PW,height:PH,color:C.dark});
  pg.drawRectangle({x:0,y:PH-6,width:PW,height:6,color:C.gold});
  pg.drawText('Aurum Vault',{x:M,y:PH-100,size:40,font:fB,color:C.white});
  pg.drawText('Password Backup',{x:M,y:PH-130,size:16,font:fR,color:C.gold});
  const now=new Date().toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'});
  pg.drawText(`Diekspor: ${now}`,{x:M,y:PH-200,size:11,font:fR,color:C.muted});
  pg.drawText(`Total entri: ${vault.length}`,{x:M,y:PH-216,size:11,font:fR,color:C.muted});
  pg.drawRectangle({x:M,y:PH-330,width:CW,height:72,color:rgb(.9,.2,.2),opacity:.12,borderColor:rgb(.9,.3,.3),borderWidth:1});
  pg.drawText('!  DOKUMEN SENSITIF',{x:M+12,y:PH-286,size:11,font:fB,color:rgb(.95,.4,.4)});
  pg.drawText('Simpan di tempat aman. Jangan bagikan kepada siapapun.',{x:M+12,y:PH-303,size:10,font:fR,color:C.muted});
  pg.drawText(excludeSecrets?'Field rahasia (password, kartu, seed phrase) TIDAK disertakan.':'Dokumen ini berisi password dalam format plaintext. Hapus setelah dipakai.',{x:M+12,y:PH-318,size:10,font:fR,color:C.muted});
  wm(pg);
  // Entries
  np();
  const gr=new Map<string,VaultEntry[]>();
  for(const e of vault){if(!gr.has(e.cat))gr.set(e.cat,[]);const grp=gr.get(e.cat);if(grp)grp.push(e);}
  for(const [cid,ents] of gr){
    en(30);
    pg.drawRectangle({x:M,y:y-22,width:CW,height:24,color:C.dark});
    pg.drawText(safe(cl(cid,customCats)).toUpperCase(),{x:M+10,y:y-14,size:9,font:fB,color:C.gold});
    y-=32;
    for(const e of ents){
      const pairs=entryPdfPairs(e,fieldDefsFor?fieldDefsFor(e.cat):[],excludeSecrets);
      // Hitung total baris SETELAH wrapping (bukan cuma jumlah field) agar
      // page-break (en) tidak salah estimasi saat ada value yang di-wrap
      // jadi beberapa baris.
      const wrapped=pairs.map(([lb,val,mono])=>[safe(lb),wrapText(safe(val),mono?fM:fR,8.5),mono] as const);
      const totalLines=wrapped.reduce((n,[,lines])=>n+lines.length,0);
      en(totalLines*LH+28);
      pg.drawText(safe(e.name)+(e.fav?'  [FAV]':''),{x:M,y,size:11,font:fB,color:C.text});
      y-=4;
      pg.drawLine({start:{x:M,y},end:{x:M+CW,y},thickness:.4,color:C.line});
      y-=LH;
      for(const [lb,lines,mono] of wrapped){
        for(let i=0;i<lines.length;i++){
          en(LH);
          if(i===0)pg.drawText(`${lb}:`,{x:M,y,size:8.5,font:fB,color:C.muted});
          pg.drawText(lines[i],{x:M+75,y,size:8.5,font:mono?fM:fR,color:C.text});
          y-=LH;
        }
      }
      y-=8;
    }
    y-=4;
  }
  // Footer semua halaman
  const tot=doc.getPageCount();
  const pgs=doc.getPages();
  for(let i=1;i<tot;i++){wm(pgs[i]);ft(pgs[i],i,tot-1);}
  const bytes=await doc.save();
  const blob=new Blob([bytes as unknown as ArrayBuffer],{type:'application/pdf'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download=`vault-backup-${new Date().toISOString().slice(0,10)}.pdf`;
  document.body.appendChild(a);a.click();document.body.removeChild(a);
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
