import { getDrillSubTaxonKeys, getNubKey } from "../../VAL_Web_Utilities/js/gbifOccFacetCounts.js";
import { occQuery } from "../../VAL_Web_Utilities/js/gbifOccQuery.js";
import { getGbifTaxonKeyFromName, getGbifTaxonFromKey } from "../../VAL_Web_Utilities/js/fetchGbifSpecies.js";
const FACET_ARGS = 'facetLimit=1200000';
const VT_SCOPE = ['gadmGid=USA.46_1', 'stateProvince=vermont&stateProvince=vermont (State)&hasCoordinate=false'];

let searchTerm;
let exploreUrl;
let target = '_self'; //window.open setting, see https://developer.mozilla.org/en-US/docs/Web/API/Window/open

/*
GBIF occurrence counts by year:
https://api.gbif.org/v1/occurrence/search?gadmGid=USA.46_1&scientificName=Danaus%20plexippus&facet=year&facetLimit=1200000&limit=0
https://api.gbif.org/v1/occurrence/search?stateProvince=vermont&hasCoordinate=false&scientificName=Danaus%20plexippus&facet=year&facetLimit=1200000&limit=0
*/
async function fetchAllByKey(taxonKey, fileConfig) {
    let self = await getGbifTaxonFromKey(taxonKey); //retrieve species info for species-list taxonKey - to get nubKey for below
    let nub = await getNubKey(self); //WORKAROUND: self.nubKey is null for most kingdoms since the COL XR republication. See gbifOccFacetCounts.js.
    let srch = `taxonKey=${nub ? nub : taxonKey}`;
    let subs = {keys:[]};
    subs = await getDrillSubTaxonKeys(fileConfig, self, nub); //empty unless this taxon needs a drill-down - see gbifOccFacetCounts.js
    for (const key of subs.keys) {
        srch += `&taxonKey=${key}`; //add sub-nubKeys to searchTerm to be used by fetchAll
    }
    console.log(`gbifCountsByYearByTaxonKey(${taxonKey}) | self-nubKey:`, nub, 'sub-nubKeys:', subs.keys, 'searchTerm:', srch);
    
    searchTerm = srch; exploreUrl = fileConfig.dataConfig.exploreUrl;
    let res = await fetchAll(srch, fileConfig);
    res.keys = subs.keys.push(nub); //add self nubKey to array of keys for species-list key
    res.search = srch; //return our enhanced searchTerm for caller to use
    return res;
}
async function fetchAllByName(taxonName, fileConfig) {
    searchTerm = `scientificName=${taxonName}`; exploreUrl = fileConfig.dataConfig.exploreUrl;
    return await fetchAll(`scientificName=${taxonName}`, fileConfig);
}
/*
    occQuery does the scope expansion, the fetching, the rate-limit handling, the merge across scope
    queries and the daily cache - see gbifOccQuery.js. All that is left here is the year arithmetic.
    dropScopeTaxa because searchTerm IS the taxon: an atlas scoped by taxonomy would otherwise OR
    its own taxon filters with ours and widen the query instead of narrowing it.

    Throwing when a scope query goes unanswered matches what Promise.all did before, and keeps a
    chart from quietly drawing a partial year.
*/
async function fetchAll(searchTerm, fileConfig) {
    const res = await occQuery(fileConfig, {search:searchTerm, facet:'year', facetArgs:FACET_ARGS,
                                            dropScopeTaxa:true, scope: fileConfig ? null : VT_SCOPE});
    if (res.missed) {throw new Error(`gbifCountsByYear: ${res.missed} of ${res.queries.length} queries unanswered`);}
    /*
        GBIF only returns facets for years that have records. Fill in every year from the first
        record through this year, with zeros, so years without records show up on the chart as
        gaps. Running through this year, not the last record, also shows recent absences.
    */
    let max = 0, counts = [];
    const years = Object.keys(res.counts).map(Number).filter(Number.isInteger);
    if (years.length) {
        const first = Math.min(...years);
        const last = Math.max(new Date().getFullYear(), ...years);
        for (let year = first; year <= last; year++) {
            const count = res.counts[year] || 0;
            max = count > max ? count : max;
            counts.push({'name':year, 'count':count});
        }
    }
    return {total:res.total, max:max, counts:counts};
}
export async function gbifCountsByYearByTaxonName(taxonName, taxonRank, htmlId, fileConfig, siteName) {
    let taxonKey = await getGbifTaxonKeyFromName(taxonName, taxonRank);
    if (taxonKey) {
        gbifCountsByYearByTaxonKey(taxonKey, htmlId, fileConfig, siteName);
    } else {
        fetchAllByName(taxonName, fileConfig)
        .then(data => {
            gbifCountsByYear(data, htmlId, siteName);
        })
        .catch(err => {
            console.log(`ERROR gbifCountsByYearByTaxonName: `, err);
        }) 
    }
}
export async function gbifCountsByYearByTaxonKey(taxonKey, htmlId, fileConfig, siteName) {
    fetchAllByKey(taxonKey, fileConfig)
    .then(data => {
        gbifCountsByYear(data, htmlId, siteName);
    })
    .catch(err => {
        console.log(`ERROR gbifCountsByYearByTaxonKey:`, err);
    }) 
}
function gbifCountsByYear(data, htmlId, siteName) {
    // set dimensions and margins of the graph
    let yMax = d3.max(data.counts, d => d.count);
    var margin = {top: 15, right: 30, bottom: 30, left: 30 + (String(yMax).length-3)*7};
    var width = 400 - margin.left - margin.right; var minWidth = width; 
    var height = 250 - margin.top - margin.bottom;

    console.log(`gbifCountsByYear data`, data);
    width = data.counts.length * 10 - margin.left - margin.right;
    width = width >= minWidth ? width : minWidth;

    // append the svg object to the body of the page
    const svg = d3.select(`#${htmlId}`)
        .append("svg")
        .attr("width", width + margin.left + margin.right)
        .attr("height", height + margin.top + margin.bottom)
        .append("g")
        .attr("transform", `translate(${margin.left},${margin.top})`);

    // Chart title
    svg.append("text")
        //.attr("x", width / 2 )
        .attr("x", 150 )
        .attr("y", 0)
        .style("text-anchor", "middle")
        //.text(`${taxonName} Observations by Year`)
        .text(`GBIF Observations by Year`)

    // X axis
    var x = d3.scaleBand()
        //.range([ 0, width ])
        .range([ width, 0 ])
        .domain(data.counts.map(function(d) { return d.name; }))
        .padding(0.2);
        svg.append("g")
        .attr("transform", "translate(0," + height + ")")
        .call(d3.axisBottom(x))
        .selectAll("text")
        //.attr("transform", "translate(-10, 0)rotate(-45)")
        .attr("transform", "translate(-12, 5)rotate(-90)")
        .style("text-anchor", "end");

    // Scale Y axis range
    var y = d3.scaleLinear()
        .domain([0, data.max*(1.1)])
        .range([height, 0]);
    // Create Y Axis with only whole number tickmarks
    let yAxis;
    if (yMax > 10) {
        yAxis = d3.axisLeft(y); //auto-range tick values, auto-format large numbers
    } else {
        yAxis = d3.axisLeft(y)
            .tickValues(d3.range(yMax+1)) //only allow tick divisions at whole numbers
            .tickFormat(d3.format(".0f")); //specify whole number values at ticks w/o decimals
    }
    svg.append("g").call(yAxis);

    /*
        One column per year: a full-height, invisible hit area plus the bar. The hit area lets
        users hover a year with no records (its bar has no height) and see that it is zero.
        Years with records get a bar at least MIN_BAR px tall, so a year with a handful of
        records is still visibly different from an empty year when other years have thousands.
    */
    const MIN_BAR = 2;
    const barTop = d => d.count ? Math.min(y(d.count), height - MIN_BAR) : height;
    const pad = (x.step() - x.bandwidth()) / 2;
    const cols = svg.selectAll("g.yearCol")
        .data(data.counts)
        .enter()
        .append("g")
        .attr("class", "yearCol")
        .attr("transform", d => `translate(${x(d.name)},0)`)
        .on("mouseover", handleMouseOver)
        .on("mouseout", handleMouseOut)
        .on("click", handleClick)
        .style("cursor", d => d.count ? "pointer" : "default");
    cols.append("rect")
        .attr("class", "yearHit")
        .attr("x", -pad)
        .attr("width", x.step())
        .attr("height", height)
        .attr("fill", "#000")
        .attr("fill-opacity", 0);
    cols.append("rect")
        .attr("class", "yearBar")
        .attr("y", barTop)
        .attr("width", x.bandwidth())
        .attr("height", d => height - barTop(d))
        .attr("fill", "#69b3a2");

    let tooltip = d3.select(`#${htmlId}`).append("div").attr("class", "d3tooltip");;

    // Mouseover event handler
    function handleMouseOver(event, d) {
        const col = d3.select(this);
        col.select(".yearBar").attr("fill", "orange");
        col.select(".yearHit").attr("fill-opacity", 0.06); // shade the column, so an empty year shows where it is

        tooltip
            .html(`Year: ${d.name}<br>${d.count ? `Count: ${d.count}` : 'No records'}`)
            .style("left", (event.pageX-50) + "px")
            .style("top", (event.pageY-50) + "px")
            .style("display", "block");
    }
    // Mouseout event handler
    function handleMouseOut(event, d) {
        const col = d3.select(this);
        col.select(".yearBar").attr("fill", "#69b3a2");
        col.select(".yearHit").attr("fill-opacity", 0);

        tooltip.style("display", "none");
    }
    // Click event handler
    function handleClick(event, d) {
        if (!d.count) {return;} //nothing to explore for a year with no records
        //recall that Wordpress reserves the query parameter 'year'. We end-run around that by using param gbif-year
        //which is converted to 'year' within our gbif data widget implementation.
        let url = `${exploreUrl}?siteName=${siteName}&${searchTerm}&gbif-year=${d.name}&view=TABLE`;
        console.log('gbifCountsByYear=>handleClick', url);
        if (exploreUrl && searchTerm) {
            window.open(url, target); //https://developer.mozilla.org/en-US/docs/Web/API/Window/open
        }
    }
}