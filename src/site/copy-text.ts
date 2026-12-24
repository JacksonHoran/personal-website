/** Puts text on the clipboard. The answer is false when the browser allows neither way of doing it. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyTheOldWay(text);
  }
}

/** Some browsers inside other apps refuse the clipboard above but still allow this. */
function copyTheOldWay(text: string): boolean {
  let copied = false;
  const onCopy = (e: ClipboardEvent) => {
    if (!e.clipboardData) return;
    e.clipboardData.setData('text/plain', text);
    e.preventDefault();
    copied = true;
  };
  document.addEventListener('copy', onCopy);
  const allowed = document.execCommand('copy');
  document.removeEventListener('copy', onCopy);
  return allowed && copied;
}
