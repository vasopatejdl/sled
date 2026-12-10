/* Results for the result slides. Source: the local EduPack replica (Level 3 Standard, all bulk
   materials, EUR), ../edupack/case/out, 10 December 2026.
   A value left as null keeps its marked placeholder on the slide. Values may contain HTML.
   Charts come from data/charts.js (scripts/build-charts.py); a file assets/charts/<name>.svg
   or .png is used only when charts.js has no chart of that name.
   Caveat: the M1 ranges are local EduPack data; the bounds of the squared index are not yet
   confirmed in the real program (check one: Epoxy/HS carbon UD, 4.14 to 9.03 kJ/kg here). */
window.RESULTS = {
  author: "Kristian Koleno",

  santa: {
    classes: "Unidirectional carbon-fibre composites. 1634 of 3904 materials pass the screens: service at −56.5 °C and K<sub>Ic</sub> ≥ 15 MPa·m<sup>½</sup>.",
    ranking: [
      "PEEK / IM carbon, UD prepreg",
      "<b style=\"color:var(--santa)\">Epoxy / HS carbon, UD prepreg</b>",
      "Epoxy / HS carbon, UD infused",
      "BMI / HS carbon, UD prepreg",
      "Polyimide / HS carbon, woven prepreg"
    ],
    material: "Epoxy / HS carbon fibre, UD prepreg",
    why: "PEEK / IM carbon ranks first, but its estimated minimum service temperature (−70 to −50 °C) only overlaps the limit. Applied to the whole range, the cold screen removes it, and this one (−123 to −73 °C) ranks first. Mass at <i>M</i> = 800 kg (assumed): 5.5 kg, against 44 kg in Ti-6Al-4V and 266 kg in Al 7075-T6.",
    industry: "Leaf-spring landing gear: steel or composite legs.",
    decidedBy: "the objective: α is huge, so mass decides",
    process: "Prepreg lay-up, autoclave cure",
    processWhy: "Only one sleigh is made, so no expensive mould. For this shape, size and material, EduPack allows only two methods: autoclave moulding and hand lay-up.",
    processSteps: "Cut the sheets, lay them in a curved mould with the fibres along the runner, then heat them under pressure until the resin sets.",
    shapeLimit: "Here an I-section takes the 5.5 kg solid runner to about 1.8 kg.",
    hybrid: { face: "Here: the same epoxy / HS carbon UD prepreg.", core: "A closed-cell polymer foam, chosen by shear strength per density." },
    eco: "306 kg CO₂ for the solid 5.5 kg runner (4 400 MJ): material 91 %, manufacture 9 %. About 102 kg as a sandwich. In Ti-6Al-4V: 1 840 kg.",
    production: { faces: "UD prepreg, laid up by hand and cured in an autoclave", core: "Foam core machined to shape and co-cured between the faces", join: "Sole bolted through inserts, with a glass ply between carbon and any metal against galvanic corrosion", limits: "The autoclave must fit the curved runner; the taper needs ply drops; faces can only be a few plies thin" }
  },

  explorer: {
    classes: "Woods, along the grain. 2440 pass: −50 °C, K<sub>Ic</sub> ≥ 2 MPa·m<sup>½</sup> (the depth <i>h</i> has a maximum), yield ≥ 30 MPa.",
    material: "A light softwood: spruce or fir",
    why: "The index alone favours foams; the toughness floor removes them. Real sledges use ash or hickory on a UHMWPE sole: tougher in impact and wear than the index sees.",
    decidedBy: "the constraints: cold, toughness and the limit on depth",
    process: "Sawn, then steam-bent or laminated",
    processWhy: "A small batch. EduPack has no record for bending wood."
  },

  kids: {
    material: "PE-HD",
    why: "The index picks softwood; PE-HD ranks 215th. The process overrules the index.",
    batch: "100 000 sleds a year",
    decidedBy: "the batch size and the process cost, not the index",
    process: "Injection moulding",
    processWhy: "About 2.5 to 6.5 € a sled, runners and seat in one part. Wood needs sawing, bending and joinery for every part."
  },

  compare: {
    discussion: "Santa's runner is decided by the objective, the explorer's by the constraints, the kids' by the batch."
  }
};
