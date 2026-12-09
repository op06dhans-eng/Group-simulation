import sys, pathlib, json
src = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2])
r = lambda n: (src/n).read_text(encoding='utf-8')
html = '''<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>淡水河口：紅藍對抗</title>
<meta name="claude:search" content="淡水河口紅藍對抗，是一款十回合的六角格兵棋推演教學遊戲。玩家在淡水河口的立體陰影地圖上指揮不具名的紅軍或藍軍棋子，同時下令、同時結算，可以單人對電腦，也可以兩組在同一台裝置輪流。畫面左邊是地圖與棋子，右邊是命令面板、概念卡與戰後檢討。又稱淡水保衛戰、回合制戰棋、桌上推演。">
<style>
%s
%s
</style>
</head>
<body>
<div id="app"><div id="mapwrap"><svg id="map" viewBox="0 0 %d %d" xmlns="http://www.w3.org/2000/svg"></svg><div id="gl"></div><div id="mapctl"></div><div id="maptip"></div><div id="maplegend"></div></div><div id="panel"></div></div>
<div id="menu"></div><div id="pass"></div><div id="toast"></div>
<script src="config.js?v=1"></script>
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
out.write_text(html, encoding='utf-8'); print('built', out, len(html)//1024, 'KB')
