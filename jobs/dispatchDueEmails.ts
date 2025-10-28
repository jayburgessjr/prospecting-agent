export async function dispatchDueEmailsOnce() {
  const res = await fetch(`${process.env.NEXT_PUBLIC_BASE_URL}/api/send`, { method: "POST" });
  if (!res.ok) throw new Error(`dispatcher failed: ${res.status}`);
  return res.json();
}
