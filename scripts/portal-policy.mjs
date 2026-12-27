import { webUrl } from "./web-safety.mjs";

export function manualJobBoard(value) {
  const host = webUrl(value)?.hostname || "";
  if (/(?:^|\.)indeed\.[a-z.]+$/i.test(host)) return "Indeed";
  if (/(?:^|\.)naukri\.com$/i.test(host)) return "Naukri";
  return /(?:^|\.)(?:linkedin\.com|foundit\.in|shine\.com|apna\.co|internshala\.com)$/i.test(host) ? "Job board" : "";
}

export function hostedApplication(value) {
  const url = webUrl(value,{httpsOnly:true});
  if (!url || url.port) return null;
  if (/^(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io$/.test(url.hostname)) {
    return {kind:"greenhouse", name:"Greenhouse", url};
  }
  if (url.hostname !== "jobs.ashbyhq.com") return null;
  const path = url.pathname.match(/^\/[^/]+\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}(?:\/application)?\/?$/i);
  if (path) url.pathname = url.pathname.replace(/\/+$/,"").replace(/\/application$/i,"") + "/application";
  return {kind:"ashby",name:"Ashby",url};
}

export function isAshbyFormRead(url, method, body) {
  if (url?.origin !== "https://jobs.ashbyhq.com" || url.pathname !== "/api/non-user-graphql"
      || method !== "POST" || !["ApiJobPosting","ApiOrganizationFromHostedJobsPageName"].includes(body?.operationName)
      || typeof body.query !== "string" || body.query.length > 16000) return false;
  return new RegExp("^\\s*query\\s+" + body.operationName + "\\b").test(body.query)
    && !/\b(?:mutation|subscription)\b/i.test(body.query);
}
