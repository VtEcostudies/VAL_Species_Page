/*
    Range by Region tab: a small map of Vermont's nine ANR biophysical regions, with the regions
    where GBIF holds occurrence records of the taxon shaded. No individual points are drawn.
    Beside the map, a table gives each region's record count and records by decade, with an
    All regions total. Each row links to the data explorer, filtered to that region's outline
    and to the years chosen on the slider.

    For each region we ask GBIF for a count only (limit=0) inside that region's outline, through
    occQuery, so the requests share the page's rate-limit handling and daily cache. Region outlines
    come from js/vtBioRegionsData.js, which scripts/build_vt_bioregions.py generates from
    geojson/Polygon_VT_Biophysical_Regions.geojson. Large regions are split into two or three
    non-overlapping pieces so each request stays short enough for GBIF; their counts are summed.

    The taxon is resolved the same way as the History tab (gbifCountsByYear.js): the species-list
    key's backbone nubKey, plus any drill-down sub-keys.

    Each region query asks for a year facet as well, so the year-range slider can redraw the map
    from counts already in hand, with no new GBIF requests. With the full range selected the
    counts include records that have no year; any narrower range counts only dated records.

    Records counted: occurrenceStatus PRESENT, no geospatial issues, and basis of record other
    than fossil or living (captive or cultivated) specimen. Records without coordinates cannot be
    placed in a region and are not counted here.
*/
import { occQuery } from "../../VAL_Web_Utilities/js/gbifOccQuery.js";
import { getDrillSubTaxonKeys, getNubKey } from "../../VAL_Web_Utilities/js/gbifOccFacetCounts.js";
import { getGbifTaxonFromKey } from "../../VAL_Web_Utilities/js/fetchGbifSpecies.js";
import { vtBioRegions } from "./vtBioRegionsData.js";

const RECORD_FILTER = 'occurrenceStatus=PRESENT&hasGeospatialIssue=false'
    + ['HUMAN_OBSERVATION', 'MACHINE_OBSERVATION', 'PRESERVED_SPECIMEN', 'MATERIAL_SAMPLE', 'OCCURRENCE', 'OBSERVATION']
        .map(b => `&basisOfRecord=${b}`).join('');
const SVG_NS = 'http://www.w3.org/2000/svg';
const nFmt = new Intl.NumberFormat();

async function taxonSearchTerm(taxonKey, fileConfig) {
    let self = await getGbifTaxonFromKey(taxonKey);
    let nub = await getNubKey(self);
    let srch = `taxonKey=${nub ? nub : taxonKey}`;
    let subs = await getDrillSubTaxonKeys(fileConfig, self, nub);
    for (const key of subs.keys) {srch += `&taxonKey=${key}`;}
    return srch;
}

//One count per region piece, with a year facet. A piece GBIF did not answer makes the whole region
//unknown (null), never a partial number.
async function countRegion(region, search, fileConfig) {
    const parts = await Promise.all(region.wkt.map(wkt =>
        occQuery(fileConfig, {search: `${search}&${RECORD_FILTER}`, dropScopeTaxa: true,
                              facet: 'year', facetArgs: 'facetLimit=1000',
                              scope: [`geometry=${wkt.replace(/ /g, '+')}`]})
    ));
    if (parts.some(p => !Number.isFinite(p.total))) {return null;}
    const byYear = {};
    let total = 0;
    for (const p of parts) {
        total += p.total;
        for (const [yr, n] of Object.entries(p.counts)) {byYear[yr] = (byYear[yr] || 0) + n;}
    }
    return {total, byYear};
}

export async function gbifBioRegionsByTaxonKey(taxonKey, htmlId, fileConfig, siteName = 'val') {
    const ele = document.getElementById(htmlId);
    if (!ele) {return;}
    drawShell(ele);
    try {
        const search = await taxonSearchTerm(taxonKey, fileConfig);
        console.log(`gbifBioRegionsByTaxonKey(${taxonKey}) | searchTerm:`, search);
        //Same explorer link as the Vermont Records count at the top of the page: all records, not
        //just the ones with coordinates that this map can place.
        const exploreUrl = fileConfig.dataConfig.exploreUrl;
        if (exploreUrl) {ele.dataset.explore = `${exploreUrl}?siteName=${siteName}&${search}&view=MAP`;}
        const data = await Promise.all(vtBioRegions.regions.map(r => countRegion(r, search, fileConfig)));
        ele.classList.remove('loading');
        initYearSlider(ele, data);
    } catch (err) {
        console.log('ERROR gbifBioRegionsByTaxonKey:', err);
        ele.querySelector('.bioRegionNote').textContent = 'Could not load GBIF records for the biophysical regions.';
    }
}

/*
    Load the map the first time its tab is opened, so the page does not spend GBIF requests on a
    tab nobody looks at. The tab itself is switched by openTab() in the page's inline script.
*/
export function initBioRegionTab(taxonKey, htmlId, fileConfig, siteName = 'val', tabId = 'regionTab') {
    const tab = document.getElementById(tabId);
    if (!tab) {return;}
    let loaded = false;
    tab.addEventListener('click', () => {
        if (loaded) {return;}
        loaded = true;
        gbifBioRegionsByTaxonKey(taxonKey, htmlId, fileConfig, siteName);
    });
}

function drawShell(ele) {
    ele.innerHTML = '';
    ele.classList.add('bioRegionTab', 'loading');
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${vtBioRegions.width} ${vtBioRegions.height}`);
    svg.setAttribute('class', 'bioRegionMap');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Map of Vermont biophysical regions');
    const list = document.createElement('div');
    list.className = 'bioRegionList';
    const years = document.createElement('div');
    years.className = 'bioRegionYears';
    years.hidden = true;
    years.innerHTML = '<div class="bioRegionYearLabel"></div>'
        + '<div class="bioRegionSlider"><div class="bioRegionTrack"><div class="bioRegionRange"></div></div>'
        + '<input type="range" class="yrFrom" aria-label="From year">'
        + '<input type="range" class="yrTo" aria-label="To year"></div>';
    const rows = document.createElement('table');
    const head = document.createElement('tr');
    head.className = 'bioRegionHead';
    head.innerHTML = '<td></td><td class="bioRegionCount">Records</td><td class="bioRegionSparkHead">By decade</td>';
    rows.appendChild(head);
    vtBioRegions.regions.forEach(r => {
        const path = document.createElementNS(SVG_NS, 'path');
        path.setAttribute('d', r.d);
        path.dataset.region = r.id;
        const title = document.createElementNS(SVG_NS, 'title');
        title.textContent = r.name;
        path.appendChild(title);
        svg.appendChild(path);
        const tr = document.createElement('tr');
        tr.dataset.region = r.id;
        const name = document.createElement('td');
        name.innerHTML = '<i class="bioRegionKey"></i>';
        name.appendChild(document.createTextNode(r.name));
        const cnt = document.createElement('td');
        cnt.className = 'bioRegionCount';
        cnt.textContent = '…';
        const spark = document.createElement('td');
        spark.className = 'bioRegionSpark';
        tr.append(name, cnt, spark);
        //Hovering a row outlines its region on the map
        tr.addEventListener('mouseenter', () => path.classList.add('hover'));
        tr.addEventListener('mouseleave', () => path.classList.remove('hover'));
        followRowLink(tr);
        rows.appendChild(tr);
    });
    //Totals row: all regions together
    const all = document.createElement('tr');
    all.className = 'bioRegionTotal';
    all.dataset.region = 'all';
    all.innerHTML = '<td>All regions</td><td class="bioRegionCount">…</td><td class="bioRegionSpark"></td>';
    followRowLink(all);
    rows.appendChild(all);
    const note = document.createElement('div');
    note.className = 'bioRegionNote';
    note.textContent = 'Loading GBIF records…';
    list.append(years, rows, note);
    ele.append(svg, list);
}

/*
    Year-range slider: two range inputs over one track. The earliest year is the earliest
    record in any region; the latest is the current year. Full range = all records.
*/
function initYearSlider(ele, data) {
    const yrs = [];
    data.forEach(d => {if (d) {Object.keys(d.byYear).forEach(y => yrs.push(Number(y)));}});
    const thisYear = new Date().getFullYear();
    const min = yrs.length ? Math.min(...yrs) : thisYear;
    const max = Math.max(thisYear, ...yrs);
    const box = ele.querySelector('.bioRegionYears');
    const from = box.querySelector('.yrFrom'), to = box.querySelector('.yrTo');
    for (const inp of [from, to]) {inp.min = min; inp.max = max; inp.step = 1;}
    from.value = min; to.value = max;
    drawSparks(ele, data, min, max);
    const redraw = () => {
        let a = Number(from.value), b = Number(to.value);
        if (a > b) {if (document.activeElement === from) {from.value = a = b;} else {to.value = b = a;}}
        const all = (a == min && b == max);
        box.querySelector('.bioRegionYearLabel').textContent = all ? `All years (${min}–${max})` : (a == b ? `${a}` : `${a}–${b}`);
        const span = max - min || 1;
        const range = box.querySelector('.bioRegionRange');
        range.style.left = `${(a - min) / span * 100}%`;
        range.style.right = `${(max - b) / span * 100}%`;
        //Dim the decade bars that fall wholly outside the chosen years
        ele.querySelectorAll('.bioRegionSpark rect').forEach(r => {
            const d0 = Number(r.dataset.decade);
            r.classList.toggle('out', d0 + 9 < a || d0 > b);
        });
        fillCounts(ele, data.map(d => {
            if (!d) {return null;}
            if (all) {return d.total;}
            let n = 0;
            for (const [y, c] of Object.entries(d.byYear)) {if (y >= a && y <= b) {n += c;}}
            return n;
        }), all ? null : [a, b]);
    };
    from.addEventListener('input', redraw);
    to.addEventListener('input', redraw);
    box.hidden = yrs.length < 2;
    redraw();
}

/*
    Data explorer link for one row: the taxon, plus the region's outline (all regions: none) and
    the slider's years (full range: none). The explorer reads 'gbif-year' because WordPress
    reserves the query parameter 'year'. A split region passes one geometry per piece, which
    GBIF ORs together.
*/
function exploreHref(ele, region, years) {
    if (!ele.dataset.explore) {return null;}
    let href = ele.dataset.explore;
    if (region) {href += region.wkt.map(wkt => `&geometry=${encodeURIComponent(wkt)}`).join('');}
    if (years) {href += `&gbif-year=${years[0] == years[1] ? years[0] : `${years[0]},${years[1]}`}`;}
    return href;
}

//Put a row's count in its cell, as a link to the data explorer when there is one
function setCountCell(row, text, href, title) {
    const cell = row.querySelector('.bioRegionCount');
    cell.innerHTML = '';
    const num = document.createElement(href ? 'a' : 'span');
    num.textContent = text;
    if (href) {num.href = href; num.title = title;}
    cell.appendChild(num);
    row.classList.toggle('bioRegionLink', !!href);
    row.title = href ? title : '';
}

//Clicking anywhere on a linked row follows its count link
function followRowLink(row) {
    row.addEventListener('click', evt => {
        const link = row.querySelector('.bioRegionCount a');
        if (link && !evt.target.closest('a')) {link.click();}
    });
}

function fillCounts(ele, counts, years = null) {
    let found = 0, total = 0, unknown = 0;
    const during = years ? ` from ${years[0] == years[1] ? years[0] : `${years[0]} to ${years[1]}`}` : '';
    vtBioRegions.regions.forEach((r, i) => {
        const c = counts[i];
        const path = ele.querySelector(`path[data-region="${r.id}"]`);
        const row = ele.querySelector(`tr[data-region="${r.id}"]`);
        path.classList.remove('on'); row.classList.remove('on');
        //No link for a region with no records. One GBIF did not answer keeps its link, since the explorer may.
        const href = c === 0 ? null : exploreHref(ele, r, years);
        const tip = `Click to open records of this taxon in ${r.name}${during} in the data explorer.`;
        if (c === null) {
            unknown++;
            setCountCell(row, '?', href, tip);
            path.querySelector('title').textContent = `${r.name}: no answer from GBIF`;
            return;
        }
        total += c;
        if (c > 0) {found++; path.classList.add('on'); row.classList.add('on');}
        setCountCell(row, nFmt.format(c), href, tip);
        path.querySelector('title').textContent = `${r.name}: ${nFmt.format(c)} record${c == 1 ? '' : 's'}`;
    });
    //The total links to the data explorer, which shows all records of the taxon (with or without coordinates)
    setCountCell(ele.querySelector('tr.bioRegionTotal'),
        unknown ? `${nFmt.format(total)}+` : nFmt.format(total),
        exploreHref(ele, null, years),
        `Records with coordinates in these regions. Click to open all Vermont records of this taxon${during} in the data explorer.`);
    //The note is only for problems now
    const note = ele.querySelector('.bioRegionNote');
    note.textContent = unknown ? `GBIF did not answer for ${unknown} region${unknown == 1 ? '' : 's'}; reload to try again.` : '';
    note.hidden = !unknown;
    ele.querySelector('svg').setAttribute('aria-label',
        `Map of Vermont biophysical regions. ${found} of ${vtBioRegions.regions.length} regions have GBIF records.`);
}

/*
    Records by decade for each region: one small bar per decade, from the decade of the earliest
    record in any region to the current decade. Each row is scaled to its own busiest decade
    (square-root scale, so a few old records still show), because the point is the shape of each
    region's history, not comparing regions - the counts column does that.
*/
function drawSparks(ele, data, min, max) {
    const first = Math.floor(min / 10) * 10, last = Math.floor(max / 10) * 10;
    const decades = [];
    for (let d = first; d <= last; d += 10) {decades.push(d);}
    const bw = 9, gap = 2, h = 16, w = decades.length * (bw + gap) - gap;
    const head = ele.querySelector('.bioRegionSparkHead');
    if (head) {head.textContent = `By decade, ${first}s–${last}s`;}
    const allYears = {};
    data.forEach(d => {if (d) {for (const [y, c] of Object.entries(d.byYear)) {allYears[y] = (allYears[y] || 0) + c;}}});
    const rowsToDraw = vtBioRegions.regions.map((r, i) => ({id: r.id, name: r.name, d: data[i]}))
        .concat([{id: 'all', name: 'All regions', d: {byYear: allYears}}]);
    rowsToDraw.forEach(r => {
        const td = ele.querySelector(`tr[data-region="${r.id}"] .bioRegionSpark`);
        td.innerHTML = '';
        const d = r.d;
        if (!d) {return;}
        const per = decades.map(dec => {
            let n = 0;
            for (const [y, c] of Object.entries(d.byYear)) {if (y >= dec && y < dec + 10) {n += c;}}
            return n;
        });
        const top = Math.max(...per);
        const svg = document.createElementNS(SVG_NS, 'svg');
        svg.setAttribute('width', w); svg.setAttribute('height', h);
        svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
        decades.forEach((dec, j) => {
            const n = per[j];
            const bh = n ? Math.max(2, Math.round(Math.sqrt(n / top) * h)) : 1;
            const rect = document.createElementNS(SVG_NS, 'rect');
            rect.setAttribute('x', j * (bw + gap)); rect.setAttribute('y', h - bh);
            rect.setAttribute('width', bw); rect.setAttribute('height', bh);
            rect.dataset.decade = dec;
            if (!n) {rect.classList.add('none');}
            const t = document.createElementNS(SVG_NS, 'title');
            t.textContent = `${r.name}, ${dec}s: ${nFmt.format(n)} record${n == 1 ? '' : 's'}`;
            rect.appendChild(t);
            svg.appendChild(rect);
        });
        td.appendChild(svg);
    });
}
