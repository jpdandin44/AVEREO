// SHA-256 incrémental (FIPS 180-4), mémoire bornée ? un morceau + 64 octets.
const K = new Uint32Array([
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
const rr = (x,n) => (x >>> n) | (x << (32-n));
export async function empreinteParMorceaux(blob, tailleMorceau = 1024 * 1024) {
  if (!Number.isInteger(tailleMorceau) || tailleMorceau < 1) throw new Error("Taille de morceau invalide.");
  const h = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
  const w = new Uint32Array(64), pending = new Uint8Array(64); let used = 0;
  function block(b) {
    const v = new DataView(b.buffer,b.byteOffset,64);
    for(let i=0;i<16;i++) w[i]=v.getUint32(i*4);
    for(let i=16;i<64;i++) { const x=w[i-15], y=w[i-2]; w[i]=w[i-16]+(rr(x,7)^rr(x,18)^(x>>>3))+w[i-7]+(rr(y,17)^rr(y,19)^(y>>>10)); }
    let [a,b1,c,d,e,f,g,h1]=h;
    for(let i=0;i<64;i++) { const t1=(h1+(rr(e,6)^rr(e,11)^rr(e,25))+((e&f)^(~e&g))+K[i]+w[i])|0;
      const t2=((rr(a,2)^rr(a,13)^rr(a,22))+((a&b1)^(a&c)^(b1&c)))|0;
      h1=g;g=f;f=e;e=(d+t1)|0;d=c;c=b1;b1=a;a=(t1+t2)|0; }
    [a,b1,c,d,e,f,g,h1].forEach((v,i)=>h[i]+=v);
  }
  function feed(bytes) { for(const b of bytes) { pending[used++]=b; if(used===64) {block(pending);used=0;} } }
  for(let i=0;i<blob.size;i+=tailleMorceau) feed(new Uint8Array(await blob.slice(i,i+tailleMorceau).arrayBuffer()));
  const padding = new Uint8Array(used < 56 ? 64-used : 128-used); padding[0]=128;
  const view=new DataView(padding.buffer); const bits=blob.size*8;
  view.setUint32(padding.length-8, Math.floor(bits/4294967296)); view.setUint32(padding.length-4,bits>>>0);
  feed(padding);
  return [...h].map(v=>v.toString(16).padStart(8,"0")).join("");
}
