import { lookup } from "node:dns/promises";
import { BlockList, isIP } from "node:net";
import { request } from "node:https";

export function webUrl(value, { httpsOnly = false } = {}) {
  if (typeof value !== "string" || !value.trim() || value.length > 4096 || /[\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && (httpsOnly || url.protocol !== "http:")) return null;
    return url.username || url.password ? null : url;
  } catch { return null; }
}

const nonPublic = new BlockList();
for (const [address, mask] of [
  ["0.0.0.0",8],["10.0.0.0",8],["100.64.0.0",10],["127.0.0.0",8],["169.254.0.0",16],
  ["172.16.0.0",12],["192.0.0.0",24],["192.0.2.0",24],["192.168.0.0",16],
  ["198.18.0.0",15],["198.51.100.0",24],["203.0.113.0",24],["224.0.0.0",3],
]) nonPublic.addSubnet(address,mask,"ipv4");
for (const [address, mask] of [["2001::",23],["2001:db8::",32],["2002::",16],["3fff::",20]]) {
  nonPublic.addSubnet(address,mask,"ipv6");
}
const globalV6 = new BlockList();
globalV6.addSubnet("2000::",3,"ipv6");

export async function publicAddresses(hostname) {
  const host = hostname.replace(/^\[|\]$/g,"");
  if (!host.includes(".") && !isIP(host)) throw new Error("A public hostname is required");
  const addresses = isIP(host) ? [{address:host,family:isIP(host)}] : await lookup(host,{all:true});
  if (!addresses.length || addresses.some(({address,family}) => nonPublic.check(address,family===6?"ipv6":"ipv4")
      || (family===6 && !globalV6.check(address,"ipv6")))) throw new Error("Only public web destinations are supported");
  return addresses;
}

export async function fetchPublicFeed(value) {
  let url = webUrl(value,{httpsOnly:true});
  const signal = AbortSignal.timeout(12000);
  for (let redirects=0; redirects<=3; redirects++) {
    if (!url || (url.port && url.port!=="443")) throw new Error("RSS feeds require public HTTPS on the standard port");
    const addresses = await publicAddresses(url.hostname);
    const response = await new Promise((resolve,reject) => {
      const req = request(url,{ signal, agent:false, headers:{ Accept:"application/rss+xml, application/atom+xml, application/xml, text/xml" },
        lookup(_host,options,callback) {
          const address = addresses[0];
          if (options.all) callback(null,addresses);
          else callback(null,address.address,address.family);
        },
      },resolve);
      req.on("error",reject);
      req.end();
    });
    if ([301,302,303,307,308].includes(response.statusCode)) {
      response.destroy();
      url = response.headers.location ? webUrl(new URL(response.headers.location,url).href,{httpsOnly:true}) : null;
      continue;
    }
    if (response.statusCode!==200) {
      response.destroy();
      throw new Error("RSS server returned HTTP "+response.statusCode);
    }
    const chunks=[];
    let size=0;
    for await (const chunk of response) {
      size+=chunk.length;
      if (size>2*1024*1024) throw new Error("RSS feed exceeds 2 MB");
      chunks.push(chunk);
    }
    return Buffer.concat(chunks).toString("utf8");
  }
  throw new Error("RSS feed redirected too many times");
}
