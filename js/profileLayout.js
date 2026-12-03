/*
    Species profile page layout.

    The profile page body used to be copied into six host pages (_profile.html and
    page-species-profile.php in VAL_Species_Page, VAL_Data_Explorers and
    VAL_Remote_Explorers), so every layout change had to be made six times. The body
    now lives here, and each host page only provides its <head> and an empty container.
    The WordPress template is shared/page-species-profile.php in VAL_WordPress_Explorers
    (MVAL still runs an older one, mval/page-species-profile.php there).

        <div id="speciesProfile"></div>                         (static html pages)
        <div id="speciesProfile" data-layout="wordpress"></div> (WordPress templates)

    This module must be the first import in valSpeciesPage.js. ES modules evaluate in
    import order, and some imported modules look up page elements when they load
    (eg. valSpeciesMap.js looks for #zoomVT), so the markup has to exist before then.

    A host page that still has its own copy of the markup has no #speciesProfile
    container, and this module leaves it alone. That keeps old host pages working
    until they are updated.
*/

/*
    Layout used by the static html pages.
    NOTE: #rowTopMessage is never closed, so the browser nests everything after it
    inside that row. This matches the html pages as they were. Fixing it changes the
    page layout, so do that as a separate, tested change.
*/
const htmlLayout = `
    <div class="container">
        <div class="row" id="rowTopMessage">
            <div class="col-lg-12">
                <label id="common" class="speciesCommon"></label>
                <label id="taxon" class="speciesTaxon"></label>
            </div>
        <hr>
        <div class="row rowTopContent" id="rowTopContent">
            <div class="col-lg-6 bottom-align colTopContent" id="colTopImage">
                <img src="" id="iconicImage" class="bottom-align iconicImage" />
                <label id="iconicImageAttrib" class="imageAttrib"></label>
            </div>
            <div class="col-lg-6 colTopContent" id="colTopStats">
                <div class="row">
                    <div class="col-lg-5" id="divTopStats" class="speciesStats">
                        <div class="speciesStatsBlock"><b><label class="speciesStatsLabel">S-Rank:</label></b><label id="srank" class="speciesStatsValue"></label></div>
                        <div class="speciesStatsBlock"><b><label class="speciesStatsLabel">SGCN:</label></b><label id="sgcn" class="speciesStatsValue"></label></div>
                        <div class="speciesStatsBlock"><b><label class="speciesStatsLabel">G-Rank:</label></b><label id="grank" class="speciesStatsValue"></label></div>
                        <div class="speciesStatsBlock"><b><label class="speciesStatsLabel">IUCN:</label></b><label id="iucn" class="speciesStatsValue"></label></div>
                    </div>
                    <div class="col-lg-7" id="divTopStats" class="speciesStats">
                        <div class="speciesStatsBlock"><b><label class="speciesStatsLabel" id="vtLbl">Vermont Records:</label></b><label id="vtRec" class="speciesStatsValue"></label></div>
                        <div class="speciesStatsBlock"><b><label class="speciesStatsLabel" id="fsLbl">First VT Record:</label></b><label id="fsRec" class="speciesStatsValue"></label></div>
                        <div class="speciesStatsBlock"><b><label class="speciesStatsLabel" id="lsLbl">Last VT Record:</label></b><label id="lsRec" class="speciesStatsValue"></label></div>
                        <div class="speciesStatsBlock"><b><label class="speciesStatsLabel" id="teLbl">VT List:</label></b><label id="TndE" class="speciesStatsValue"></label></div>
                    </div>
                </div>
                <div class="row taxonDetailBottom">
                    <div class="col-lg-12 tab">
                        <button id="phenoTab" class="tabLinksTop" onclick="openTab(event, 'Phenology', 'tabContentTop', 'tabLinksTop')">Phenology</button>
                        <button id="histoTab" class="tabLinksTop" onclick="openTab(event, 'History', 'tabContentTop', 'tabLinksTop')">History</button>
                        <button id="obsIdTab" class="tabLinksTop" onclick="openTab(event, 'NeedsId', 'tabContentTop', 'tabLinksTop')">iNaturalist</button>
                        <button id="regionTab" class="tabLinksTop" onclick="openTab(event, 'Regions', 'tabContentTop', 'tabLinksTop')">Range by Region</button>
                    </div>
                    <div id="Phenology" class="tabContentTop">
                        <div id="speciesCountsByWeek" class="tabContent"></div>
                    </div>
                    <div id="History" class="tabContentTop">
                        <div id="speciesCountsByYear" class="tabContent"></div>
                    </div>
                    <div id="NeedsId" class="tabContentTop">
                        <div id="inatTaxonObsDonut" class="tabContent"></div>
                    </div>
                    <div id="Regions" class="tabContentTop">
                        <div id="speciesBioRegions"></div>
                    </div>
                </div>
            </div>
        </div>
        <hr>
        <div class="row" id="rowMidContent">
            <div class="col-lg-12">
                <p id="wikiText"></p>
            </div>
        </div>
        <hr>
        <div class="row justify-content-center" id="rowBotContent">
            <div class="col-lg-auto tab">
                <button id="distrTab" class="tabLinksBot" onclick="openTab(event, 'Distr', 'tabContentBot', 'tabLinksBot')">Suitability/Distribution</button>
                <button id="aboutTab" class="tabLinksBot" onclick="openTab(event, 'About', 'tabContentBot', 'tabLinksBot')">About</button>
                <button id="occMapTab" class="tabLinksBot" onclick="openTab(event, 'occMap', 'tabContentBot', 'tabLinksBot')">Observations</button>
            </div>
            <div id="Distr" class="col-lg-auto tabContentBot">
                <img id="speciesDistribution" class="speciesDistribution center-image"/>
                <p id="speciesDistMissing" style="display:none;"></p>
            </div>
            <div id="About" class="tabContentBot">
                <div id="wikiPageHtml" class="">
                    <div class="row" id="wikiPageRow1">
                        <div class="col-lg-auto" id="wikiPageRow1Col1"></div>
                    </div>
                    <div class="row" id="wikiPageRow2">
                        <div class="col-lg-8" id="wikiPageRow2Col1"></div>
                        <div class="col-lg-3 offset-1 wikiSidebar mx-auto text-center" id="wikiPageRow2Col2"></div>
                    </div>
                    <div class="row" id="wikiPageRow3">
                        <div class="col-lg-auto" id="wikiPageRow3Col1"></div>
                    </div>
                    <div class="row" id="wikiPageRowLast">
                        <div class="col-lg-auto" id="wikiPageRowLastCol1"></div>
                    </div>
                </div>
            </div>
            <div id="occMap" class="tabContentBot" style="height:600px;width:100%;overflow:hidden;">
                <button id="zoomVT" class="map-button">Zoom VT</button>
            </div>
        </div>
    </div>
`;

/*
    Layout used by the WordPress page templates. It differs from the html layout in
    column widths and classes, and it has no Observations map tab.
*/
const wordpressLayout = `
  <div class="container">
        <div class="row" id="rowTopMessage">
            <div class="col-lg-12">
                <label id="common" class="speciesCommon"></label>
                <label id="taxon" class="speciesTaxon"></label>
            </div>
        </div>
        <hr>
        <div class="row" id="rowTopContent">
            <div class="col-lg-6" id="divTopImage">
                <img src="" id="iconicImage" class="iconicImage" />
                <label id="iconicImageAttrib" class="imageAttrib"></label>
            </div>
            <div class="col-lg-6">
                <div class="row">
                    <div class="col-lg-6" id="divTopStats" class="speciesStats">
                        <div class="speciesStatsBlock"><label class="speciesStatsLabel"><b>S-Rank:</b></label><label id="srank" class="speciesStatsValue"></label></div>
                        <div class="speciesStatsBlock"><label class="speciesStatsLabel"><b>SGCN:</b></label><label id="sgcn" class="speciesStatsValue"></label></div>
                        <div class="speciesStatsBlock"><label class="speciesStatsLabel"><b>G-Rank:</b></label><label id="grank" class="speciesStatsValue"></label></div>
                        <div class="speciesStatsBlock"><label class="speciesStatsLabel"><b>IUCN:</b></label><label id="iucn" class="speciesStatsValue"></label></div>
                    </div>
                    <div class="col-lg-6" id="divTopStats" class="speciesStats">
                        <div class="speciesStatsBlock"><b><label class="speciesStatsLabel" id="vtLbl">Vermont Records:</label></b><label id="vtRec" class="speciesStatsValue"></label></div>
                        <div class="speciesStatsBlock"><b><label class="speciesStatsLabel" id="fsLbl">First VT Record:</label></b><label id="fsRec" class="speciesStatsValue"></label></div>
                        <div class="speciesStatsBlock"><b><label class="speciesStatsLabel" id="lsLbl">Last VT Record:</label></b><label id="lsRec" class="speciesStatsValue"></label></div>
                        <div class="speciesStatsBlock"><b><label class="speciesStatsLabel" id="teLbl">VT List:</label></b><label id="TndE" class="speciesStatsValue"></label></div>
                    </div>
                </div>
                <div class="row taxonDetailBottom">
                    <div class="col-lg-12 tab">
                        <button id="phenoTab" class="tabLinksTop" onclick="openTab(event, 'Phenology', 'tabContentTop', 'tabLinksTop')">Phenology</button>
                        <button id="histoTab" class="tabLinksTop" onclick="openTab(event, 'History', 'tabContentTop', 'tabLinksTop')">History</button>
                        <button id="obsIdTab" class="tabLinksTop" onclick="openTab(event, 'NeedsId', 'tabContentTop', 'tabLinksTop')">iNaturalist</button>
                        <button id="regionTab" class="tabLinksTop" onclick="openTab(event, 'Regions', 'tabContentTop', 'tabLinksTop')">Range by Region</button>
                    </div>
                    <div id="Phenology" class="tabContentTop">
                        <div id="speciesCountsByWeek" class=""></div>
                    </div>
                    <div id="History" class="tabContentTop">
                        <div id="speciesCountsByYear" class=""></div>
                    </div>
                    <div id="NeedsId" class="tabContentTop">
                        <div id="inatTaxonObsDonut" class=""></div>
                    </div>
                    <div id="Regions" class="tabContentTop">
                        <div id="speciesBioRegions"></div>
                    </div>
                </div>
            </div>
        </div>
        <hr>
        <div class="row" id="rowMidContent">
            <div class="col-lg-12">
                <p id="wikiText"></p>
            </div>
        </div>
        <hr>
        <div class="row otherInfoTabs" id="rowBotContent">
            <div class="col-lg-auto tab">
                <button id="distrTab" class="tabLinksBot" onclick="openTab(event, 'Distr', 'tabContentBot', 'tabLinksBot')">Suitability/Distribution</button>
                <button id="aboutTab" class="tabLinksBot" onclick="openTab(event, 'About', 'tabContentBot', 'tabLinksBot')">About</button>
            </div>
            <div id="Distr" class="col-lg-auto tabContentBot">
                <img id="speciesDistribution" class="speciesDistribution center-image"/>
                <p id="speciesDistMissing" style="display:none;"></p>
            </div>
            <div id="About" class="tabContentBot">
                <div id="wikiPageHtml" class="">
                    <div class="row" id="wikiPageRow1">
                        <div class="col-lg-auto" id="wikiPageRow1Col1"></div>
                    </div>
                    <div class="row justify-content-center" id="wikiPageRow2">
                        <div class="col-lg-8" id="wikiPageRow2Col1"></div>
                        <div class="col-lg-4 wikiSidebar mx-auto text-center" id="wikiPageRow2Col2"></div>
                    </div>
                    <div class="row" id="wikiPageRow3">
                        <div class="col-lg-auto" id="wikiPageRow3Col1"></div>
                    </div>
                    <div class="row" id="wikiPageRowLast">
                        <div class="col-lg-auto" id="wikiPageRowLastCol1"></div>
                    </div>
                </div>
            </div>
        </div>
  </div>
`;

const layouts = {html: htmlLayout, wordpress: wordpressLayout};

/*
    Show one tab and hide the others in its group. The tab buttons call this from
    their inline onclick, so it has to be a global.
*/
export function openTab(evt, tabEleId, tabContentClass, tabLinkClass) {
    var i, tabcontent, tablinks;
    tabcontent = document.getElementsByClassName(tabContentClass);
    for (i = 0; i < tabcontent.length; i++) {
        tabcontent[i].style.display = "none";
    }
    tablinks = document.getElementsByClassName(tabLinkClass);
    for (i = 0; i < tablinks.length; i++) {
        tablinks[i].className = tablinks[i].className.replace(" active", "");
    }
    document.getElementById(tabEleId).style.display = "block";
    if (evt.currentTarget) {
        evt.currentTarget.className += " active";
    }
    window.dispatchEvent(new Event('resize'));
}
window.openTab = openTab;

const host = document.getElementById('speciesProfile');
if (host) {
    const layoutName = host.dataset.layout || 'html';
    if (!layouts[layoutName]) {
        console.error(`profileLayout: unknown data-layout '${layoutName}'. Using 'html'.`);
    }
    host.innerHTML = layouts[layoutName] || layouts.html;
    // Open the default tab in each group, as the host pages' inline script used to.
    document.getElementById('phenoTab')?.click();
    document.getElementById('aboutTab')?.click();
}
