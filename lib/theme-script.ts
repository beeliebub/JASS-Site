import { DAY_THEME, NIGHT_THEME, OWN_DAY_THEME, OWN_NIGHT_THEME, STORAGE_KEY_COLOR, STORAGE_KEY_THEME } from "@/lib/themes";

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
 * From a color somebody picked it works out what the themes "own-day" and
 * "own-night" in app/styles/themes.css are made of: `--own`, the ink that is
 * read best on it, and two versions that can be read as text, a deeper one on
 * light paper and a brighter one on dark. The brightness is that of `luminance`
 * in lib/color.ts; at 0.179 black and white text are equally easy to read.
 */
export const THEME_SCRIPT = `(function(){
var root=document.documentElement,night=matchMedia("(prefers-color-scheme: dark)");
function stored(key){try{return localStorage.getItem(key)}catch(e){return null}}
function apply(){
var theme=stored("${STORAGE_KEY_THEME}"),color=stored("${STORAGE_KEY_COLOR}"),own=/^#[0-9a-f]{6}$/i.test(color||"");
if(own)mix(color);
var known=(root.dataset.themes||"").split(" ").concat(own?["${OWN_DAY_THEME}","${OWN_NIGHT_THEME}"]:[]);
root.dataset.theme=theme&&known.indexOf(theme)>-1?theme:night.matches?"${NIGHT_THEME}":"${DAY_THEME}";
}
function mix(color){
var parts=[1,3,5].map(function(i){return parseInt(color.substr(i,2),16)}),style=root.style;
function light(c){return[.2126,.7152,.0722].reduce(function(sum,weight,i){
var part=c[i]/255;
return sum+weight*(part<=.04045?part/12.92:Math.pow((part+.055)/1.055,2.4))},0)}
function toward(end,enough){var c=parts;
while(!enough(light(c)))c=c.map(function(part){return part+(end-part)*.05});
return"rgb("+c.map(Math.round).join(" ")+")"}
style.setProperty("--own",color);
style.setProperty("--own-ink",light(parts)>.179?"#000000":"#ffffff");
style.setProperty("--own-deep",toward(0,function(l){return l<.1}));
style.setProperty("--own-bright",toward(255,function(l){return l>.32}));
}
apply();
night.addEventListener("change",apply);
addEventListener("storage",apply);
addEventListener("${THEME_CHOSEN}",apply);
})()`;
