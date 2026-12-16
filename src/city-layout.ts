// Geometry registered to the portrait artwork. Points are fractions of the
// unscaled painting, with north toward the top and the Vistula at its foot.
type Point = [x:number,y:number];
export const citySize = {width:1024,height:1536};

export const landmarkPositions: Point[] = [
  [.251,.326], // Rynek Główny: the stalls
  [.435,.291], // Sukiennice
  [.687,.286], // Bazylika Mariacka
  [.770,.128], // Brama Floriańska
  [.839,.054], // Barbakan
  [.490,.824], // Wawel Royal Castle
  [.107,.928], // Smocza Jama
];

export const windows: Point[][] = [
  [[.207,.311],[.226,.321],[.244,.328],[.264,.324],[.274,.337],[.294,.338],[.314,.337],[.207,.334]],
  [[.304,.301],[.337,.309],[.370,.313],[.403,.315],[.444,.318],[.471,.319],[.504,.319],[.535,.323],[.549,.324]],
  [[.645,.218],[.649,.251],[.654,.273],[.693,.243],[.691,.268],[.690,.300],[.664,.315],[.728,.300],[.759,.286]],
  [[.767,.129],[.771,.141],[.773,.145],[.743,.168],[.716,.181],[.697,.195],[.682,.207],[.665,.223]],
  [[.790,.064],[.808,.071],[.830,.075],[.843,.081],[.861,.077],[.886,.076],[.900,.066],[.897,.054]],
  [[.168,.838],[.199,.853],[.228,.852],[.296,.844],[.351,.824],[.399,.827],[.446,.835],[.481,.837],[.505,.832],[.540,.846],[.564,.847],[.650,.827]],
  [[.108,.928],[.085,.942],[.172,.947],[.229,.945],[.289,.941],[.367,.941],[.514,.931],[.657,.92]],
];

// Floriańska, the square, then Grodzka down to the northern approach to Wawel.
export const route: Point[] = [
  [.835,.080],[.796,.100],[.763,.153],[.718,.181],[.667,.229],[.619,.274],
  [.606,.319],[.570,.359],[.596,.407],[.621,.459],[.634,.511],
  [.642,.552],[.636,.586],[.616,.625],[.614,.673],[.604,.710],
  [.589,.756],[.546,.775],
];

type StreetName = {name:string;at:Point;side:'east'|'west';offset:number};
export const streetNames: StreetName[] = [
  {name:'Plac Wszystkich Świętych',at:[.423,.493],side:'west',offset:-5},
  {name:'Saints Peter and Paul',at:[.735,.595],side:'east',offset:-17},
  {name:'St. Andrew’s Church',at:[.696,.679],side:'east',offset:17},
  {name:'Kanonicza',at:[.220,.659],side:'west',offset:-4},
  {name:'Grodzka',at:[.620,.642],side:'west',offset:-13},
  {name:'Planty',at:[.934,.371],side:'west',offset:0},
  {name:'Wisła · Vistula',at:[.552,.961],side:'east',offset:-3},
];

export const riverside: Point[] = [
  [.070,.957],[.161,.972],[.253,.972],[.366,.969],
  [.501,.961],[.621,.943],[.733,.927],[.844,.919],[.949,.900],
];

export const smoke: Point[] = [
  [.176,.335],[.263,.317],[.385,.261],[.626,.246],[.800,.330],
  [.408,.439],[.347,.498],[.737,.472],[.449,.583],[.309,.664],
  [.417,.766],[.546,.775],[.200,.823],[.708,.751],
];

export const walkers = [
  {from:[.258,.349],to:[.452,.356],speed:.023,phase:.23,coat:'#722f36'},
  {from:[.615,.434],to:[.633,.489],speed:.019,phase:.71,coat:'#394b57'},
  {from:[.246,.499],to:[.517,.489],speed:.032,phase:.03,coat:'#405443'},
  {from:[.638,.575],to:[.620,.644],speed:.025,phase:.53,coat:'#7b5b3e'},
  {from:[.653,.231],to:[.730,.177],speed:.031,phase:.57,coat:'#604558'},
  {from:[.360,.94],to:[.497,.925],speed:.025,phase:.30,coat:'#514e72'},
];
export const carriageWay: [Point,Point] = [[.337,.349],[.550,.345]];
export const dragonWay: [Point,Point,Point] = [[.120,.920],[.275,.645],[.811,.740]];
