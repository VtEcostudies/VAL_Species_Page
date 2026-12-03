/*
    Fetch a species distribution map file.
*/

import { fetchImgFile } from "../../VAL_Web_Utilities/js/commonUtilities.js";

//Distribution maps are in species_profiles/distribution-png on the app server (gbifDataConfig.js hostConfig.appUrls)
const imgDistFileUrl = fileConfig => `${fileConfig.hostConfig.appUrls.speciesProfiles}distribution-png`;

export async function fetchSpeciesDistMap(taxonName=false, fileConfig, xtn='png') {
    if (taxonName) {
        return await fetchImgFile(`${imgDistFileUrl(fileConfig)}/${taxonName.split(' ').join('_')}.${xtn}`, xtn);
    } else {
        console.log(`fetchSpeciesDistMap | No taxonName`);
        return false;
    }
}

export function getImgSource(taxonName=false, fileConfig) {
    let imgUrl = `${imgDistFileUrl(fileConfig)}/${taxonName.split(' ').join('_')}.png`;
    console.log(`fetchSpeciesDistMap::getImgSource | `, imgUrl);
    return imgUrl;
}