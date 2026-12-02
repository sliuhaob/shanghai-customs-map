# 上海海关办公地图

按行政区、海关、街道或大厅查找办公地点。点击地图标记或目录条目可以查看门牌、楼层、窗口、表格原文与定位来源。

## 数据

`assets/locations.json` 保留《上海海关各隶属海关办公地点》表格的 35 条原始记录，通过 `sites[].records` 对应到 34 处实际地址。同楼办公的两组记录分别共用标记。金山海关的两个门牌分别标注。

每处地址都附有公开地图来源。`sources[].bd09` 是来源提供的百度坐标，`wgs84` 用于本页底图，`gcj02` 用于高德地图链接。数组顺序均为经度、纬度。坐标换算使用 [coordtransform](https://github.com/wandergis/coordtransform)，并迭代校正至转换前的 GCJ-02 位置。

## 本地查看与发布

网站由静态文件组成。可在本目录运行 `npx http-server . -c-1`，打开其本地网址。地图文件采用 PMTiles 格式，由支持 HTTP Range 的静态服务器按需读取。GitHub Pages 发布源为 `main` 分支的根目录。

## 地图来源

上海及周边的矢量底图和办公点周边的街道图随站点托管，源自 [Protomaps 2026-12-01 版](https://maps.protomaps.com/builds/) 和 [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)。点位与底图使用独立数据文件。地图前端使用 Leaflet、Leaflet.markercluster 和 protomaps-leaflet，许可文本位于 `vendor/`。
