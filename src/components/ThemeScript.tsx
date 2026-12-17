// Applies the saved font scale (and the splash cover) before paint. The app is always dark.
export default function ThemeScript() {
  const js = `try{var s=JSON.parse(localStorage.getItem('hk-scale')||'1');document.documentElement.style.setProperty('--font-scale',s)}catch(e){}try{if(sessionStorage.getItem('hk-splash')!=='1'&&location.pathname.indexOf('/admin')!==0)document.documentElement.dataset.splash='1'}catch(e){}`;
  return <script dangerouslySetInnerHTML={{ __html: js }} />;
}
