'use strict';

const byId = id => document.getElementById(id);

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(ns, 'use');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
}

function externalLink(url, text, className) {
  const link = element('a', className, text);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

const placePin = '<svg class="pin-shape" viewBox="0 0 29 36" aria-hidden="true"><path d="M14.5 1.5C7.6 1.5 2.9 6.4 2.9 12.5c0 7.7 8.1 17.6 11.6 21.6 3.5-4 11.6-13.9 11.6-21.6 0-6.1-4.7-11-11.6-11Z"/><circle cx="14.5" cy="12.5" r="3.8"/></svg>';

function markerIcon(selected = false) {
  return L.divIcon({className: `location-pin${selected ? ' selected-pin' : ''}`, html: placePin, iconSize: [29, 36], iconAnchor: [14.5, 34], tooltipAnchor: [0, -33]});
}

function makeMap() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const map = L.map('map', {
    zoomControl: false, attributionControl: false, minZoom: 7, maxZoom: 18, zoomSnap: .25,
    zoomAnimation: !reducedMotion, fadeAnimation: !reducedMotion,
    maxBounds: [[30.51, 120.75], [31.93, 122.1]], maxBoundsViscosity: 1,
  });
  L.control.attribution({prefix: false}).addTo(map);
  L.control.scale({imperial: false, maxWidth: 85}).addTo(map);

  const palette = {
    earth: '#f4f2e9', water: '#b7d6d8', buildings: '#c8c7b9',
    park_a: '#dce6d1', park_b: '#d3e2cc', wood_a: '#d4e4ce', wood_b: '#cadfc8',
    scrub_a: '#dbe6cd', scrub_b: '#dce7ce', sand: '#e7e2c9', beach: '#e8e1c6', glacier: '#eff5f1',
    industrial: '#e6e4d9', school: '#eee7d8', hospital: '#eee1db', zoo: '#d8e5d0',
    aerodrome: '#e4e3da', runway: '#c9c7bb', pedestrian: '#e8e4d9', pier: '#e6e0cf',
    major: '#fffdf4', railway: '#a7aa99', boundaries: '#abb7a7',
    roads_label_minor: '#676b61', roads_label_minor_halo: '#fbfaf3',
    roads_label_major: '#5c645b', roads_label_major_halo: '#fbfaf4',
    city_label: '#525e51', city_label_halo: '#fffdf4', state_label: '#687a64',
    state_label_halo: '#fffdf4', country_label: '#425b51', ocean_label: '#537d84',
    landcover: {grassland: '#e0e8d5', barren: '#ede9d8', urban_area: '#edeadf', farmland: '#e5ead8', glacier: '#eef4ef', scrub: '#dae6d0', forest: '#cfdfc8'},
  };
  const rules = protomapsL.paintRules(palette);
  const firstRoad = rules.findIndex(rule => rule.dataLayer === 'roads');
  rules.splice(firstRoad, 0, {
    dataLayer: 'roads', filter: (zoom, feature) => ['major_road', 'highway'].includes(feature.props.kind),
    symbolizer: new protomapsL.LineSymbolizer({color: '#c6bea6', width: protomapsL.linear([[6, .6], [10, 2], [13, 3.3], [16, 8.5], [18, 16.5]])}),
  });
  const base = {paintRules: rules, labelRules: protomapsL.labelRules(palette, 'zh'), noWrap: true, tileDelay: 1};
  const region = protomapsL.leafletLayer({...base, url: './assets/shanghai.pmtiles', maxDataZoom: 13,
    backgroundColor: palette.earth,
    attribution: '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a> · <a href="https://protomaps.com/" target="_blank" rel="noopener noreferrer">Protomaps</a>',
  }).addTo(map);
  // Detail tiles have transparent surroundings, so the city map stays visible between offices.
  const streets = protomapsL.leafletLayer({...base, url: './assets/streets.pmtiles', minZoom: 15, maxDataZoom: 15, zIndex: 2, attribution: ''}).addTo(map);
  const status = byId('map-loading');
  let loadingTimer;
  function showLoadState() {
    if (region.isLoading() || (map.getZoom() >= streets.options.minZoom && streets.isLoading())) {
      loadingTimer ??= window.setTimeout(() => { status.hidden = false; }, 650);
    } else {
      window.clearTimeout(loadingTimer);
      loadingTimer = undefined;
      status.hidden = true;
    }
  }
  region.on('loading load', showLoadState);
  streets.on('loading load', showLoadState);
  map.on('zoomend', showLoadState);

  const group = L.markerClusterGroup({
    animate: !reducedMotion, showCoverageOnHover: false, maxClusterRadius: zoom => zoom <= 10 ? 45 : 38,
    iconCreateFunction(cluster) {
      const count = cluster.getChildCount();
      const body = element('span');
      const circle = element('span', 'cluster-count', String(count));
      circle.setAttribute('aria-hidden', 'true');
      body.append(circle, element('span', 'sr-only', `展开附近的 ${count} 处办公地址`));
      return L.divIcon({className: 'location-cluster', html: body, iconSize: [36, 36]});
    },
  });
  group.addTo(map);
  byId('zoom-in').addEventListener('click', () => map.zoomIn());
  byId('zoom-out').addEventListener('click', () => map.zoomOut());
  map.on('zoomend', () => {
    byId('zoom-in').disabled = map.getZoom() >= map.getMaxZoom();
    byId('zoom-out').disabled = map.getZoom() <= map.getMinZoom();
  });
  return {map, group};
}

function prepareSites(data) {
  const rows = new Map(data.records.map(row => [row.id, row]));
  const addressCount = new Map();
  for (const site of data.sites) {
    for (const id of site.records) addressCount.set(id, (addressCount.get(id) || 0) + 1);
  }
  return data.sites.map(site => {
    const offices = site.records.map(id => rows.get(id));
    const names = [...new Set(offices.map(row => row.name))];
    const shortAddress = site.address.replace(`上海市${site.district}`, '');
    const services = offices.filter(row => row.detail).map(row => names.length > 1 ? `${row.name} · ${row.detail}` : row.detail);
    // Search only this site's door number when a workbook record lists two distinct addresses.
    const rawTerms = offices.filter(row => addressCount.get(row.id) === 1).map(row => row.original);
    const terms = [site.address, ...names, ...services, ...rawTerms].join(' ').normalize('NFKC').toLowerCase().replace(/\s+/g, '');
    return {...site, offices, title: names.join('、'), shortAddress, services, terms, latlng: [site.wgs84[1], site.wgs84[0]]};
  });
}

function listItem(site, select) {
  const item = element('li');
  const button = element('button', 'place');
  button.type = 'button';
  button.dataset.site = site.id;
  button.setAttribute('aria-pressed', 'false');
  const heading = element('span', 'place-heading');
  heading.append(element('span', 'place-name', site.title), element('span', 'district-tag', site.district));
  const address = element('span', 'place-address');
  address.append(icon('pin'), element('span', '', site.shortAddress));
  button.append(heading, address);
  if (site.services.length) button.append(element('span', 'place-service', site.services.join(' · ')));
  button.addEventListener('click', () => select(site, button));
  item.append(button);
  return item;
}

function sourceDetails(site) {
  const details = element('details', 'record-source');
  details.append(element('summary', '', '表格原文与定位来源'));
  for (const row of site.offices) {
    details.append(element('p', '', `表内第 ${row.id} 项　${row.name}　${row.original}`));
  }
  for (const source of site.sources) {
    const line = element('p');
    line.append(externalLink(source.url, source.label));
    details.append(line);
  }
  return details;
}

async function copyAddress(site, button, label) {
  try {
    await navigator.clipboard.writeText(site.address);
    label.textContent = '已复制';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(byId('address-text'));
    const selection = window.getSelection();
    selection.removeAllRanges(); selection.addRange(range);
    label.textContent = document.execCommand('copy') ? '已复制' : '地址已选中';
  }
  window.setTimeout(() => { if (button.isConnected) label.textContent = '复制地址'; }, 2200);
}

function renderDetail(site) {
  const content = byId('detail-content');
  const tags = element('div', 'detail-tags');
  const precision = {number: '按门牌定位', building: '按楼宇定位', street: '道路附近 · 约位', locality: '区域附近 · 约位'};
  tags.append(element('span', 'district-tag', site.district), element('span', '', precision[site.precision]));
  const title = element('h2', '', site.title);
  title.id = 'detail-title'; title.tabIndex = -1;
  const address = element('p', 'detail-address');
  const addressText = element('span', '', site.address);
  addressText.id = 'address-text';
  address.append(icon('pin'), addressText);
  content.replaceChildren(tags, title, address);
  if (site.services.length) {
    const services = element('ul', 'services');
    site.services.forEach(service => services.append(element('li', '', service)));
    content.append(services);
  }
  if (site.note) content.append(element('p', 'location-note', site.note));
  content.append(sourceDetails(site));
  const actions = element('div', 'detail-actions');
  const destination = new URL('https://uri.amap.com/marker');
  destination.search = new URLSearchParams({position: site.gcj02.join(','), name: `${site.title}（${site.shortAddress}）`, coordinate: 'gaode'}).toString();
  const openMap = externalLink(destination.href, '', 'primary-action');
  openMap.append(icon('route'), '打开高德地图');
  const copy = element('button', 'secondary-action');
  copy.type = 'button';
  const copyLabel = element('span', '', '复制地址');
  copy.append(icon('copy'), copyLabel);
  copy.addEventListener('click', () => copyAddress(site, copy, copyLabel));
  actions.append(openMap, copy);
  content.append(actions);
  byId('detail').hidden = false;
  byId('detail').scrollTop = 0;
  title.focus({preventScroll: true});
}

function start(data) {
  const sites = prepareSites(data);
  const {map, group} = makeMap();
  const markers = new Map();
  const search = byId('search');
  const district = byId('district');
  const results = byId('results');
  const sheetLayout = matchMedia('(max-width: 599px), (max-width: 740px) and (min-height: 541px)');
  const regularPin = markerIcon();
  const activePin = markerIcon(true);
  let selected = null;
  let returnFocus = null;
  let visible = sites;
  let followResults = true;

  function syncLayout() {
    byId('directory').inert = Boolean(selected) && sheetLayout.matches;
    byId('legend').hidden = Boolean(selected);
  }
  function closeDetail(restoreFocus = false) {
    if (!selected) return;
    const previous = selected;
    selected = null;
    markers.get(previous.id).setIcon(regularPin).setZIndexOffset(0);
    const row = results.querySelector(`[data-site="${previous.id}"]`);
    row?.setAttribute('aria-pressed', 'false');
    byId('detail').hidden = true;
    syncLayout();
    if (restoreFocus) (returnFocus?.isConnected ? returnFocus : row)?.focus({preventScroll: true});
  }
  function select(site, trigger) {
    closeDetail();
    selected = site;
    followResults = false;
    returnFocus = trigger;
    const row = results.querySelector(`[data-site="${site.id}"]`);
    row?.setAttribute('aria-pressed', 'true');
    if (row && trigger !== row && !sheetLayout.matches) row.scrollIntoView({block: 'nearest'});
    group.unspiderfy();
    const marker = markers.get(site.id);
    marker.setIcon(activePin).setZIndexOffset(1000);
    // A street-level view separates nearby offices and keeps the destination visible beside the card.
    map.setView(site.latlng, Math.max(16, map.getZoom()), {animate: false});
    marker.closeTooltip();
    renderDetail(site);
    syncLayout();
  }
  function fit(sitesToFit) {
    if (!sitesToFit.length) return;
    if (sitesToFit.length === 1) { map.setView(sitesToFit[0].latlng, 16, {animate: false}); return; }
    const mobile = sheetLayout.matches;
    map.fitBounds(L.latLngBounds(sitesToFit.map(site => site.latlng)), {
      paddingTopLeft: mobile ? [26, 52] : [57, 65], paddingBottomRight: mobile ? [38, 61] : [59, 60], maxZoom: 16, animate: false,
    });
  }
  function applyFilters() {
    closeDetail();
    const words = search.value.normalize('NFKC').trim().toLowerCase().split(/\s+/).filter(Boolean);
    visible = sites.filter(site => (!district.value || site.district === district.value) && words.every(word => site.terms.includes(word)));
    byId('clear-search').hidden = search.value.length === 0;
    byId('result-count').textContent = `${visible.length} 处地址`;
    if (sheetLayout.matches) search.setAttribute('aria-description', `匹配到 ${visible.length} 处地址`);
    results.replaceChildren(...visible.map(site => listItem(site, select)));
    byId('empty').hidden = visible.length > 0;
    byId('result-scroll').scrollTop = 0;
    group.clearLayers();
    group.addLayers(visible.map(site => markers.get(site.id)));
    followResults = true;
    fit(visible);
  }
  function reset() { search.value = ''; district.value = ''; applyFilters(); }

  const units = new Set(data.records.map(row => row.name)).size;
  const summary = byId('summary');
  summary.replaceChildren(element('b', '', units), ' 个海关', element('span', 'separator', '·'), element('b', '', sites.length), ' 处办公地址');
  byId('data-notes').textContent = `《上海海关各隶属海关办公地点》表格列有 ${data.records.length} 条记录，涉及 ${units} 个海关。地图按门牌整理为 ${sites.length} 处办公地址。楼层与大厅信息沿用表中写法。`;
  const districts = [...new Set(sites.map(site => site.district))].sort((a,b) => a.localeCompare(b, 'zh-CN'));
  for (const name of districts) district.append(new Option(name, name));
  for (const site of sites) {
    const marker = L.marker(site.latlng, {icon: regularPin, alt: site.title, keyboard: true, riseOnHover: true, autoPanOnFocus: false});
    const label = `${site.title}，${site.shortAddress}`;
    marker.on('add', () => marker.getElement()?.setAttribute('aria-label', label));
    marker.bindTooltip(element('span', '', site.title), {direction: 'top', opacity: 1});
    marker.on('click', () => select(site, marker.getElement()));
    markers.set(site.id, marker);
  }

  search.addEventListener('input', event => { if (!event.isComposing) applyFilters(); });
  search.addEventListener('compositionend', applyFilters);
  search.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.isComposing) { search.blur(); } });
  district.addEventListener('change', applyFilters);
  byId('clear-search').addEventListener('click', () => { search.value = ''; applyFilters(); search.focus(); });
  byId('reset-search').addEventListener('click', reset);
  byId('overview').addEventListener('click', reset);
  byId('close-detail').addEventListener('click', () => closeDetail(true));
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !byId('about').open) closeDetail(true); });
  map.on('dragstart', () => { followResults = false; });
  sheetLayout.addEventListener('change', syncLayout);
  const resizeObserver = new ResizeObserver(() => {
    map.invalidateSize({animate: false});
    if (followResults) fit(visible);
  });
  resizeObserver.observe(byId('map'));
  applyFilters();
}

const about = byId('about');
byId('open-about').addEventListener('click', () => about.showModal());
byId('close-about').addEventListener('click', () => about.close());
about.addEventListener('click', event => {
  if (event.target !== about) return;
  const bounds = about.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) about.close();
});

fetch('./assets/locations.json')
  .then(response => { if (!response.ok) throw Error(`HTTP ${response.status}`); return response.json(); })
  .then(start)
  .catch(error => {
    console.error('办公地图加载失败', error);
    byId('summary').textContent = '办公地图加载失败，请刷新重试。';
    const reload = element('button', 'text-btn', '重新加载');
    reload.addEventListener('click', () => location.reload());
    byId('summary').append(reload);
  });
