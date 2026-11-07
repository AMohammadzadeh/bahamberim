// Synthetic values only. Never accept operator-supplied personal data.
export const pii = { email: 'release-probe@example.invalid', phone: '+989123456789', password: 'probe-passphrase-115', otp: '71935' };

export function assertPrivate(event, { allowAbsentIp = false } = {}) {
  const text = JSON.stringify(event);
  if (Object.values(pii).some(value => text.includes(value))) throw Error('privacy_failed');
  if (event.user && Object.entries(event.user).some(([key, value]) => key !== 'ip_address' || value !== '[Filtered]')) throw Error('privacy_failed');
  // Missing server IP is safe only with independent receiver filtering evidence.
  const filteredIp = event.user?.ip_address === '[Filtered]';
  const absentIp = event.user?.ip_address === undefined && event.ip_address === undefined;
  if (event.ip_address !== undefined && event.ip_address !== '[Filtered]') throw Error('ip_not_filtered');
  if (!filteredIp && !(allowAbsentIp && absentIp)) throw Error('ip_not_filtered');
  const entries = event.entries ?? [];
  const request = event.request ?? entries.find(entry => entry.type === 'request')?.data;
  if (request && Object.keys(request).some(key => !['url', 'method'].includes(key) && request[key] != null && JSON.stringify(request[key]) !== '[]')) throw Error('private_request_fields');
  const exception = event.exception ?? entries.find(entry => entry.type === 'exception')?.data;
  const frames = (exception?.values ?? []).flatMap(value => value.stacktrace?.frames ?? []);
  if (!frames.length) throw Error('missing_stack');
  if (frames.some(frame => ['vars', 'pre_context', 'context_line', 'post_context'].some(key => frame[key] != null))) throw Error('private_frame_fields');
  return { frames: frames.length, ipAddress: filteredIp ? 'filtered' : 'absent' };
}
