// api/view.js — Мобільна AR сторінка
export default function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');

  const modelUrl = decodeURIComponent(req.query.src  || '');
  const filename  = decodeURIComponent(req.query.name || 'model');

  if (!modelUrl) {
    return res.status(400).send(`<!DOCTYPE html><html><body style="font-family:sans-serif;padding:40px;background:#f4f3ef">
      <h2>⚠ Відсутній параметр src</h2><p style="color:#888">Відскануй QR-код ще раз.</p>
    </body></html>`);
  }

  const safeName = filename.replace(/[<>"'&]/g, c => ({'<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','&':'&amp;'}[c]));
  const safeUrl  = modelUrl.replace(/"/g, '%22').replace(/'/g, '%27');

  return res.status(200).send(`<!DOCTYPE html>
<html lang="uk">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0,user-scalable=no">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<title>${safeName} — AR</title>
<script type="module" src="https://ajax.googleapis.com/ajax/libs/model-viewer/3.4.0/model-viewer.min.js"><\/script>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  html,body{height:100%;overflow:hidden;background:#f4f3ef}
  body{color:#1a1916;font-family:system-ui,-apple-system,sans-serif;
       display:flex;flex-direction:column;height:100dvh}
  header{
    display:flex;align-items:center;justify-content:space-between;
    padding:12px 18px;background:rgba(255,255,255,.9);
    backdrop-filter:blur(12px);
    border-bottom:1px solid #e2dfd8;flex-shrink:0;
  }
  .logo{font-weight:900;font-size:.95rem;letter-spacing:-.02em}
  .logo b{color:#2563eb}
  .fname{font-size:.68rem;color:#8a8680;max-width:58vw;
         overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  model-viewer{
    flex:1;width:100%;display:block;min-height:0;
    background:#fafaf8;--poster-color:transparent;
  }
  footer{
    padding:12px 16px 24px;background:white;
    border-top:1px solid #e2dfd8;
    display:flex;flex-direction:column;align-items:center;
    gap:10px;flex-shrink:0;
  }
  .hint{font-size:.72rem;color:#8a8680;text-align:center;line-height:1.5}
  .ar-btn{
    width:100%;max-width:340px;padding:15px 20px;
    background:linear-gradient(135deg,#2563eb,#7c3aed);
    color:#fff;border:none;border-radius:13px;
    font-size:1rem;font-weight:800;cursor:pointer;
    box-shadow:0 4px 18px rgba(37,99,235,.35);
    display:flex;align-items:center;justify-content:center;gap:9px;
    -webkit-tap-highlight-color:transparent;
    transition:transform .15s,opacity .15s;
  }
  .ar-btn:active{transform:scale(.96)}
  .ar-btn:disabled{opacity:.35;cursor:not-allowed;box-shadow:none}
  .platforms{display:flex;gap:7px;flex-wrap:wrap;justify-content:center}
  .pl{font-size:.63rem;padding:3px 11px;border-radius:20px;
      border:1px solid #e2dfd8;color:#8a8680;background:#f0eeea}
  .pl.ios{border-color:rgba(37,99,235,.3);color:#2563eb;background:#eff4ff}
  .pl.and{border-color:rgba(5,150,105,.3);color:#059669;background:rgba(5,150,105,.07)}
  .no-ar{
    display:none;font-size:.76rem;color:#e11d6a;text-align:center;
    padding:8px 14px;background:rgba(225,29,106,.06);
    border-radius:8px;border:1px solid rgba(225,29,106,.2);
    width:100%;max-width:340px;line-height:1.6;
  }
  #bar{
    position:fixed;top:0;left:0;height:3px;width:0;
    background:linear-gradient(90deg,#2563eb,#7c3aed);
    transition:width .25s;z-index:99;
  }
</style>
</head>
<body>
<div id="bar"></div>
<header>
  <div class="logo">AR<b>VIEW</b></div>
  <div class="fname">${safeName}</div>
</header>

<!--
  ar-scale="auto"  — дозволяє жести збільшення/зменшення в AR (pinch works!)
  min-camera-orbit — обмежує наближення камери, завдяки чому модель
                     з'являється меншою при першому запуску AR
  Початковий розмір задаємо через scale атрибут (0.03 = 3%)
  але AR може його змінювати жестами бо ar-scale="auto"
-->
<model-viewer
  id="mv"
  src="${safeUrl}"
  camera-controls
  auto-rotate
  shadow-intensity="1"
  environment-image="neutral"
  ar
  ar-modes="webxr scene-viewer quick-look"
  ar-scale="auto"
  ar-placement="floor"
  loading="eager"
></model-viewer>

<footer>
  <div class="hint">Крути модель пальцем · В AR — щипай щоб змінити розмір</div>
  <button class="ar-btn" id="ar-btn" onclick="launchAR()">
    📷&nbsp;&nbsp;Запустити AR
  </button>
  <div class="no-ar" id="no-ar">
    AR не підтримується.<br>
    Потрібен <strong>Safari на iPhone</strong> або <strong>Chrome на Android</strong>.
  </div>
  <div class="platforms">
    <span class="pl ios">⬢&nbsp;iOS — Quick Look</span>
    <span class="pl and">⬡&nbsp;Android — Scene Viewer</span>
  </div>
</footer>

<script>
  const mv  = document.getElementById('mv');
  const btn = document.getElementById('ar-btn');
  const err = document.getElementById('no-ar');
  const bar = document.getElementById('bar');

  // Початковий маленький масштаб для 3D превью
  // ar-scale="auto" — AR сам підбирає розмір + дозволяє pinch жести
  // Щоб AR стартував з меншого розміру — встановлюємо невеликий scale
  // який AR буде використовувати як базу перед масштабуванням жестами
  const S = 0.03;
  mv.setAttribute('scale', S + ' ' + S + ' ' + S);

  mv.addEventListener('progress', e => {
    bar.style.width = (e.detail.totalProgress * 100) + '%';
  });

  mv.addEventListener('load', () => {
    bar.style.width = '100%';
    setTimeout(() => bar.style.opacity = '0', 500);
    // Встановлюємо scale після завантаження
    mv.setAttribute('scale', S + ' ' + S + ' ' + S);
    setTimeout(() => {
      if (!mv.canActivateAR) {
        btn.disabled = true;
        err.style.display = 'block';
      }
    }, 600);
  });

  mv.addEventListener('error', () => {
    bar.style.background = '#e11d6a';
    bar.style.width = '100%';
    err.innerHTML = '❌ Помилка завантаження моделі.<br>Спробуй оновити сторінку.';
    err.style.display = 'block';
  });

  function launchAR() {
    if (mv.canActivateAR) {
      mv.activateAR();
    } else {
      err.style.display = 'block';
    }
  }
<\/script>
</body>
</html>`);
}
