// Name transliteration: Latin (casual Indian spelling) -> Devanagari / Gujarati, and between the two scripts.
const DICT={};"sheth:शेठ seth:शेठ shah:शाह patel:पटेल mehta:मेहता|મહેતા desai:देसाई joshi:जोशी trivedi:त्रिवेदी pandya:पंड्या bhatt:भट्ट thakkar:ठक्कर doshi:दोशी parikh:पारीख|પરીખ vyas:व्यास modi:मोदी gandhi:गांधी raval:रावल dave:दवे solanki:सोलंकी chauhan:चौहान jadeja:जडेजा kotak:कोटक vora:वोरा kapadia:कापडिया thakor:ठाकोर parmar:परमार rathod:राठोड makwana:मकवाणा panchal:पांचाल mistry:मिस्त्री soni:सोनी acharya:आचार्य upadhyay:उपाध्याय sharma:शर्मा gupta:गुप्ता agarwal:अग्रवाल jain:जैन singh:सिंह kumar:कुमार verma:वर्मा yadav:यादव rajput:राजपूत chaudhary:चौधरी purohit:पुरोहित bhavsar:भावसार nayak:नायक radha:राधा rahul:राहुल krishna:कृष्ण ram:राम raj:राज ravi:रवि hari:हरि kahaan:कहान parth:पार्थ arjun:अर्जुन ganesh:गणेश mahesh:महेश suresh:सुरेश ramesh:रमेश dinesh:दिनेश rajesh:राजेश nilesh:नीलेश jayesh:जयेश hitesh:हितेश ketan:केतन chirag:चिराग nikhil:निखिल kiran:किरण sanjay:संजय vijay:विजय ajay:अजय anand:आनंद manish:मनीष ashish:आशीष harsh:हर्ष dhruv:ध्रुव krish:कृष shreya:श्रेया riya:रिया diya:दिया nidhi:निधि komal:कोमल kajal:काजल payal:पायल bhavna:भावना kavita:कविता sunita:सुनीता geeta:गीता gita:गीता sita:सीता laxmi:लक्ष्मी parvati:पार्वती ananya:अनन्या aditya:आदित्य aarav:आरव vihaan:विहान reyansh:रेयांश ayaan:अयान dev:देव kush:कुश jay:जय meet:मीत het:हेत tirth:तीर्थ neel:नील hiral:हिरल kaushal:कौशल halani:हालाणी".split(" ").forEach(p=>{const [k,v]=p.split(":");DICT[k]=v.split("|")});
function nameIn(name,sc){name=(name||"").trim();if(!name||sc==="en")return name;
  const OFF=sc==="gu"?0x180:0,shift=s=>OFF?s.replace(/[ऀ-ॿ]/g,c=>String.fromCharCode(c.charCodeAt(0)+OFF)):s;
  if(/[઀-૿]/.test(name))return sc==="gu"?name:name.replace(/[઀-૿]/g,c=>String.fromCharCode(c.charCodeAt(0)-0x180));
  if(/[ऀ-ॿ]/.test(name))return shift(name);
  const C={chh:"छ",ksh:"क्ष",kh:"ख",gh:"घ",ch:"च",jh:"झ",th:"थ",dh:"ध",ph:"फ",bh:"भ",sh:"श",gy:"ज्ञ",k:"क",g:"ग",c:"क",j:"ज",t:"त",d:"द",n:"न",p:"प",b:"ब",m:"म",y:"य",r:"र",l:"ल",v:"व",w:"व",s:"स",h:"ह",f:"फ",z:"ज",x:"क्स",q:"क"};
  const V={aa:["आ","ा"],ai:["ऐ","ै"],au:["औ","ौ"],ou:["औ","ौ"],ee:["ई","ी"],ii:["ई","ी"],oo:["ऊ","ू"],uu:["ऊ","ू"],a:["अ",""],i:["इ","ि"],u:["उ","ु"],e:["ए","े"],o:["ओ","ो"]};
  const word=w=>{w=w.toLowerCase().replace(/[^a-z]/g,"");const d=DICT[w];if(d)return sc==="gu"&&d[1]?"\u0000"+d[1]:d[0];
    w=w.replace(/([^aeiou])y$/,"$1ee").replace(/ia$/,"iya").replace(/([^aeiou])i$/,"$1ee");let out="",i=0,prevC=false;
    while(i<w.length){let m=null;
      for(const L of [3,2,1]){const s=w.substr(i,L);if(C[s]){m=["c",s];break}if(V[s]){m=["v",s];break}}
      if(!m){i++;continue}
      if(m[0]==="c"){if(prevC)out+="्";out+=C[m[1]];prevC=true}
      else{const last=i+m[1].length>=w.length;
        if(prevC)out+=(m[1]==="a"&&last&&out.length>1)?"ा":V[m[1]][1];else out+=(m[1]==="ai"&&last&&i>0)?"ई":V[m[1]][0];prevC=false}
      i+=m[1].length}
    return out};
  let r=name.split(/\s+/).map(word).join(" ");
  return r.split(" ").map(x=>x[0]==="\u0000"?x.slice(1):shift(x)).join(" ")}
if(typeof module!=="undefined")module.exports=nameIn;
