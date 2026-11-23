export async function api<T>(path:string, data?:unknown, method='POST'):Promise<T> {
  const response = await fetch('/api/'+path,{
    cache:'no-store',
    ...(data === undefined ? {} : {method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}),
  });
  if (!response.ok) throw new ApiFailure(response.status);
  return response.json();
}
export class ApiFailure extends Error {
  constructor(readonly status:number) { super('Request failed'); }
}

