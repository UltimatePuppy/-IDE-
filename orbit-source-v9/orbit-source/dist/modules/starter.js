export const initialFiles = {
  'index.html': `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>My first project</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <main class="page">
    <nav class="nav">
      <a class="logo" href="#">✳ <span>studio</span></a>
      <span class="nav-note">A little space for big ideas</span>
    </nav>

    <section class="hero">
      <div class="eyebrow"><span></span> HELLO, WORLD!</div>
      <h1>작은 아이디어가<br /><em>시작되는 곳.</em></h1>
      <p>생각을 코드로, 코드를 새로운 경험으로.<br />지금 이곳에서 무언가를 만들어보세요.</p>
      <button id="helloButton">시작해 볼까요 <span>↗</span></button>
      <p class="message" id="message">당신의 첫 번째 프로젝트를 응원해요 ✨</p>
    </section>

    <footer><span>MADE WITH CURIOSITY</span><span>✳ &nbsp; KEEP CREATING</span></footer>
  </main>
  <script src="script.js"></script>
</body>
</html>`,
  'style.css': `* { box-sizing: border-box; }
body {
  margin: 0;
  color: #202c28;
  background: #f5f6ef;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}
.page { min-height: 100vh; display: flex; flex-direction: column; padding: 28px 34px; }
.nav, footer { display: flex; align-items: center; justify-content: space-between; }
.logo { color: #29463a; text-decoration: none; font-size: 22px; font-weight: 800; letter-spacing: -.06em; }
.logo span { color: #202c28; }
.nav-note { color: #88948a; font-size: 9px; }
.hero { flex: 1; display: flex; align-items: flex-start; flex-direction: column; justify-content: center; padding: 65px 0; }
.eyebrow { display: flex; align-items: center; gap: 7px; color: #76927f; font-size: 9px; font-weight: 800; letter-spacing: .14em; }
.eyebrow span { width: 6px; height: 6px; border-radius: 50%; background: #80ae8c; }
h1 { margin: 19px 0 18px; font-size: clamp(36px, 7vw, 57px); line-height: 1.18; letter-spacing: -.07em; }
h1 em { color: #85a895; font-style: normal; }
.hero > p:not(.message) { color: #849087; font-size: 12px; line-height: 1.9; }
button { margin-top: 24px; border: 0; border-radius: 5px; background: #304b3d; color: white; padding: 14px 17px; font-size: 11px; font-weight: 700; cursor: pointer; }
button span { margin-left: 18px; }
button:hover { background: #426b54; }
.message { margin-top: 16px; color: #7b9785; font-size: 10px; }
footer { padding-top: 20px; border-top: 1px solid #dce2d8; color: #99a59b; font-size: 8px; font-weight: 700; letter-spacing: .1em; }
@media (max-width: 380px) { .page { padding: 23px; } .nav-note { display: none; } }`,
  'script.js': `const button = document.querySelector('#helloButton');
const message = document.querySelector('#message');

button.addEventListener('click', () => {
  message.textContent = '멋진 아이디어를 마음껏 펼쳐보세요! 🚀';
  console.log('첫 번째 버튼을 클릭했어요!');
});

console.log('프로젝트가 준비되었습니다.');`
};

