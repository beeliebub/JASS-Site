import { DAY_THEME, NIGHT_THEME, STORAGE_KEY_ACCENT, STORAGE_KEY_THEME } from "@/lib/themes";

/** Sent to the window whenever a visitor has chosen something else. */
export const THEME_CHOSEN = "jass:theme";

/**
 * Puts the theme on <html>: the one a visitor chose, or the one that fits their
 * device. It runs in <head>, before anything is painted, so nobody sees a flash
 * of another theme, and again whenever the choice or the device changes. The
 * buttons in the footer only store the choice and leave the rest to this.
 *
 * It is the only script written into a page, and proxy.ts allows exactly this
 * text. That is why nothing can be put into it while a page is made: which
 * themes there are is read from <html data-themes="…">. What the browser has
 * stored is checked before use; a theme that no longer exists counts as no choice.
 *
 * The number 0.179 is the brightness at which black and white text are equally
 * easy to read (see `luminance` in lib/color.ts).
 */
export const THEME_SCRIPT = `(function(){
var root=document.documentElement,night=matchMedia("(prefers-color-scheme: dark)");
function stored(key){try{return localStorage.getItem(key)}catch(e){return null}}
function apply(){
var theme=stored("${STORAGE_KEY_THEME}"),color=stored("${STORAGE_KEY_ACCENT}"),style=root.style;
root.dataset.theme=theme&&(root.dataset.themes||"").split(" ").indexOf(theme)>-1?theme:night.matches?"${NIGHT_THEME}":"${DAY_THEME}";
["--primary","--primary-hover","--primary-foreground"].forEach(function(name){style.removeProperty(name)});
if(!/^#[0-9a-f]{6}$/i.test(color||""))return;
var light=[.2126,.7152,.0722].reduce(function(sum,weight,i){
var part=parseInt(color.substr(1+2*i,2),16)/255;
return sum+weight*(part<=.04045?part/12.92:Math.pow((part+.055)/1.055,2.4))},0);
style.setProperty("--primary",color);
style.setProperty("--primary-hover","color-mix(in oklab, "+color+" 82%, var(--foreground))");
style.setProperty("--primary-foreground",light>.179?"#000000":"#ffffff");
}
apply();
night.addEventListener("change",apply);
addEventListener("storage",apply);
addEventListener("${THEME_CHOSEN}",apply);
})()`;
