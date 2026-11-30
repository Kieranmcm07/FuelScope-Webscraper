export function resolveApiBase(value = '') {
  if (!value.trim()) return '/api';
  const url=new URL(value);
  const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if ((url.protocol!=='https:'&&!(url.protocol==='http:'&&local))||url.username||url.password||url.search||url.hash) throw new Error('Public backend URL must use HTTPS (HTTP is allowed only on localhost), with no credentials, query or fragment.');
  const base=url.href.replace(/\/+$/,'');
  return base.endsWith('/api')?base:base+'/api';
}
