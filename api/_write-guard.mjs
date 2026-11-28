import { randomUUID } from 'node:crypto';
import { setTimeout as pause } from 'node:timers/promises';
import { BlobPreconditionFailedError, get, put } from '@vercel/blob';

const path = 'internal/workspace-write-lease.json';
const leaseTime = 60_000;

export async function withWorkspaceWrite(write) {
  if (!process.env.BLOB_STORE_ID && !process.env.BLOB_READ_WRITE_TOKEN) {
    if (process.env.VERCEL_ENV === 'production' && process.env.REQUIRE_WRITE_GUARD === '1') {
      throw new Error('Cloud write coordination is unavailable.');
    }
    return write();
  }
  const waitUntil = Date.now() + 7000;
  const options = () => ({access:'private',abortSignal:AbortSignal.timeout(5000)});
  let lease;
  do {
    try {
      const current = await get(path,{...options(),useCache:false});
      const expiresAt = Date.now() + leaseTime;
      const payload = JSON.stringify({owner:randomUUID(),expiresAt});
      if (!current) {
        lease = await put(path,payload,{...options(),allowOverwrite:false,contentType:'application/json'});
      } else {
        const data = await new Response(current.stream).json();
        if (data.expiresAt <= Date.now()) {
          lease = await put(path,payload,{...options(),allowOverwrite:true,ifMatch:current.blob.etag,contentType:'application/json'});
        }
      }
      if (lease) break;
    } catch (error) {
      if (!(error instanceof BlobPreconditionFailedError) && !/already exists/i.test(error.message)) throw error;
    }
    await pause(220+Math.random()*160);
  } while (Date.now() < waitUntil);
  if (!lease) throw new Error('Another device is saving. Try again in a moment.');
  try {
    return await write();
  } finally {
    await put(path,'{"expiresAt":0}',{...options(),allowOverwrite:true,ifMatch:lease.etag,contentType:'application/json'}).catch(()=>{
      console.warn('Workspace write lease will release automatically.');
    });
  }
}
