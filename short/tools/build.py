import sys, pathlib, json
src = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2])
r = lambda n: (src/n).read_text(encoding='utf-8')
html = '''<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>淡水河口：紅藍對抗（精簡版）</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@900&text=%%E6%%B7%%A1%%E6%%B0%%B4%%E6%%B2%%B3%%E5%%8F%%A3%%E7%%B4%%85%%E8%%97%%8D%%E5%%B0%%8D%%E6%%8A%%97&display=swap">
<meta name="claude:search" content="淡水河口紅藍對抗，是一款五回合精簡版的六角格兵棋推演教學遊戲。玩家在淡水河口的立體陰影地圖上指揮不具名的紅軍或藍軍棋子，同時下令、同時結算，可以單人對電腦，也可以兩組在同一台裝置輪流。畫面左邊是地圖與棋子，右邊是命令面板、概念卡與戰後檢討。又稱淡水保衛戰、回合制戰棋、桌上推演。">
<style>
%s
%s
</style>
</head>
<body>
<div id="cover" role="dialog" aria-label="遊戲封面"><div class="cv">
<div class="cv-top"><span>淡江大學國際事務與戰略研究所</span><span class="cv-mut">兵棋推演教學遊戲</span></div>
<div class="cv-main"><div class="cv-txt">
<h1>淡水河口<br><span class="cv-r">紅</span><span class="cv-b">藍</span>對抗</h1><div class="cv-ed">精簡版｜五回合</div>
<p>一場五回合的攻防推演（精簡版）。攻方要拿下台北港、突破河口；守方要在援軍抵達前，用阻滯與炸橋爭取時間。在操作中理解縱深防禦、機動與火力的取捨。</p>
<div class="cv-go"><button id="coverGo" type="button">進入遊戲<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button><span class="cv-mut">約 15 分鐘｜分紅藍兩組對抗</span></div>
</div><figure class="cv-pic"><img src="%%COVERIMG%%" alt="遊戲畫面：淡水河口立體戰場"><figcaption class="cv-mut">遊戲畫面：台北港、淡江大橋至關渡一帶的立體戰場</figcaption></figure></div>
<div class="cv-bot"><b><span class="nw">設計製作｜淡江大學國際事務與戰略研究所</span>　<span class="nw">巫穎翰 助理教授</span></b><span class="cv-mut">情境為教學設計的虛擬想定</span></div>
</div></div>
<div id="app"><div id="mapwrap"><svg id="map" viewBox="0 0 %d %d" xmlns="http://www.w3.org/2000/svg"></svg><div id="gl"></div><div id="mapctl"></div><div id="maptip"></div><div id="phase"></div><div id="maplegend"></div></div><div id="panel"></div></div>
<div id="menu"></div><div id="pass"></div><div id="toast"></div>
%%CONFIG%%
<script src="https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
<script>
%s
</script>
<script>
%s
</script>
<script>
%s
</script>
<script>
window.MAPCSS = %s;
</script>
<script>
%s
</script>
<script>
%s
</script>
<script>
%s
</script>
</body>
</html>
''' % (r('style.css'), r('mapstyle.css'), 1296, 1136, r('mapdata.js'), r('rules.js'), r('ai.js'), json.dumps(r('mapstyle.css'), ensure_ascii=False), r('models.js'), r('view3d.js'), r('app.js'))
# 第三個參數：web（預設，讀同資料夾的 config.js）或 classroom（連線設定直接寫進檔案，QR 碼指向正式網址，教室電腦直接開檔就能開房間）
import os
mode = sys.argv[3] if len(sys.argv) > 3 else 'web'
build = os.environ.get('BUILD', '')
head = '<script>window.BUILD = %s;</script>\n' % json.dumps(build)
if mode == 'classroom':
    cfg = pathlib.Path(sys.argv[4]).read_text(encoding='utf-8')
    head += '<script>\n' + cfg + '\nwindow.PUBLIC_URL = "https://op06dhans-eng.github.io/Group-simulation/short/index.html";\n</script>'
else:
    head += '<script src="config.js?v=1"></script>'
html = html.replace('%CONFIG%', head)
import base64
html = html.replace('%COVERIMG%', 'data:image/jpeg;base64,' + base64.b64encode((src/'cover.jpg').read_bytes()).decode())
out.write_text(html, encoding='utf-8'); print('built', out, mode, 'BUILD', build, len(html)//1024, 'KB')
