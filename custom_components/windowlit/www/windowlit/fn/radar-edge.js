/** Feather the inside of a wet cell only. Never transfer water to dry or unobserved cells.
 * Heavy rain has dark marks. From afar they are two squares wide and the caller scales with nearest neighbour.
 * near: one square is many pixels. The marks are a quarter of every other square, and the caller smooths between the squares. */
export function rainPixels(cells, n, colours, pixels, near = false) {
  // Convert the nine colours once before writing one complete pixel per store.
  // Both views share byte order, including on a big-endian device.
  const table = new Uint8ClampedArray(3*3*4);
  for (let c=0;c<3;c++) for (let k=0;k<3;k++) {
    const at=(c*3+k)*4;
    table.set(colours[c],at);
    table[at+3]=[225,160,90][k];
  }
  const palette=new Uint32Array(table.buffer);
  const out=new Uint32Array(pixels.buffer,pixels.byteOffset,pixels.byteLength/4);
  const dry=i=>cells[i]===0 || cells[i]>=4;
  const stride=2*n;
  for (let y=0;y<n;y++) for(let x=0;x<n;x++) {
    const i=y*n+x, level=cells[i];
    if (!level || level>=4) continue;
    const c=level===3 && !near && x%5<2 && y%5<2 ? 0 : (level-1)*3, dot=level===3 && near && (x+y)%2===0 ? c : 0;
    const left=Number(x>0 && dry(i-1)), right=Number(x<n-1 && dry(i+1));
    const top=c+Number(y>0 && dry(i-n)), bottom=c+Number(y<n-1 && dry(i+n));
    const start=2*(y*stride+x);
    out[start]=palette[top+left-dot]; out[start+1]=palette[top+right];
    out[start+stride]=palette[bottom+left]; out[start+stride+1]=palette[bottom+right];
  }
}

export function compactWeather(words, thunder, expanded, selected) {
  return !!words && !words.down && !words.wet && !words.coming && !thunder && !expanded && !selected;
}
