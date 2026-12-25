/**
 * Who a request came from, for counting attempts. Caddy, the only way in,
 * puts the visitor's address last into `x-forwarded-for`; whatever stands
 * before it was sent by the visitor and can be anything.
 */
export function getClientIp(request: Request): string {
  const address = request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() || request.headers.get("x-real-ip")?.trim();
  return address ? limitKey(address) : "unknown";
}

/** One household or server usually has a whole IPv6 network of its own, so its
 * addresses count as one: the first 64 bits. */
function limitKey(address: string): string {
  if (!address.includes(":") || address.includes(".")) return address;
  const [head, tail] = address.toLowerCase().split("%", 1)[0].split("::");
  const groups = head.split(":").filter(Boolean);
  if (tail !== undefined) {
    const last = tail.split(":").filter(Boolean);
    groups.push(...Array<string>(Math.max(0, 8 - groups.length - last.length)).fill("0"), ...last);
  }
  return `${groups.slice(0, 4).map((group) => group.replace(/^0+(?=.)/, "")).join(":")}::/64`;
}
