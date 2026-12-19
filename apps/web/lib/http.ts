import { NextResponse } from "next/server";
export function ok<T>(data:T,status=200,headers?:HeadersInit){return NextResponse.json({data,error:null},{status,headers:{"Cache-Control":"no-store",...headers}})}
export function fail(status:number,code:string,message:string){return NextResponse.json({data:null,error:{code,message}},{status,headers:{"Cache-Control":"no-store"}})}
export async function parseJson(request:Request){try{return await request.json()}catch{return null}}
export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    // Next can construct request.url from the bind address instead of the
    // address the browser used, for example when listening on 0.0.0.0.
    const host = request.headers.get("host") ?? new URL(request.url).host;
    const page = new URL(origin);
    return (page.protocol === "http:" || page.protocol === "https:") && page.host === host.toLowerCase();
  } catch {
    return false;
  }
}
