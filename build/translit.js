// Name transliteration: Latin (casual Indian spelling) -> Devanagari / Gujarati, and between the two scripts.
function nameIn(name,sc){name=(name||"").trim();if(!name||sc==="en")return name;
  const OFF=sc==="gu"?0x180:0,shift=s=>OFF?s.replace(/[ऀ-ॿ]/g,c=>String.fromCharCode(c.charCodeAt(0)+OFF)):s;
  if(/[઀-૿]/.test(name))return sc==="gu"?name:name.replace(/[઀-૿]/g,c=>String.fromCharCode(c.charCodeAt(0)-0x180));
  if(/[ऀ-ॿ]/.test(name))return shift(name);
  const C={chh:"छ",ksh:"क्ष",kh:"ख",gh:"घ",ch:"च",jh:"झ",th:"थ",dh:"ध",ph:"फ",bh:"भ",sh:"श",gy:"ज्ञ",k:"क",g:"ग",c:"क",j:"ज",t:"त",d:"द",n:"न",p:"प",b:"ब",m:"म",y:"य",r:"र",l:"ल",v:"व",w:"व",s:"स",h:"ह",f:"फ",z:"ज",x:"क्स",q:"क"};
  const V={aa:["आ","ा"],ai:["ऐ","ै"],au:["औ","ौ"],ou:["औ","ौ"],ee:["ई","ी"],ii:["ई","ी"],oo:["ऊ","ू"],uu:["ऊ","ू"],a:["अ",""],i:["इ","ि"],u:["उ","ु"],e:["ए","े"],o:["ओ","ो"]};
  const word=w=>{w=w.toLowerCase().replace(/[^a-z]/g,"");let out="",i=0,prevC=false;
    while(i<w.length){let m=null;
      for(const L of [3,2,1]){const s=w.substr(i,L);if(C[s]){m=["c",s];break}if(V[s]){m=["v",s];break}}
      if(!m){i++;continue}
      if(m[0]==="c"){if(prevC)out+="्";out+=C[m[1]];prevC=true}
      else{const last=i+m[1].length>=w.length;
        if(prevC)out+=(m[1]==="a"&&last&&out.length>1)?"ा":V[m[1]][1];else out+=V[m[1]][0];prevC=false}
      i+=m[1].length}
    return out};
  let r=name.split(/\s+/).map(word).join(" ");
  if(sc==="gu"){r=shift(r);r=r.replace(/જ/g,(c,i)=>c)}return r}
if(typeof module!=="undefined")module.exports=nameIn;
