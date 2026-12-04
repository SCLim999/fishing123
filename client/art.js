// ── 海洋生物、宝物、船只绘制 (显式传入 CanvasRenderingContext2D g，无全局上下文污染) ──
const FACTS = {
  shard:     { zh:"藏宝图撕成几片分开保管，是海盗故事里的经典桥段 —— 现实里更常见的是把坐标记在航海日志里，一张图丢了就全没了。",
               en:"Splitting a treasure map into pieces is pirate-story shorthand. Real crews kept bearings in the ship's log — lose the one book and everything went with it." },
  coin:      { zh:"海底的金币多半来自沉船。船一沉，货就散在沙里，几百年后被洋流慢慢刨出来。",
               en:"Coins on the seabed usually come from wrecks — cargo scatters into the sand and currents uncover it centuries later." },
  clown:     { zh:"小丑鱼住在海葵的触手里，靠身上一层黏液不被蜇到。一群里体型最大的那条会变成雌鱼。",
               en:"Clownfish live among anemone tentacles, protected by a layer of mucus. The largest fish in a group turns female." },
  small:     { zh:"小鱼成群游不是为了热闹 —— 一大团挤在一起，捕食者很难锁定其中某一条。",
               en:"Small fish shoal for a reason: in a tight mass, a predator struggles to lock onto any single one." },
  jelly:     { zh:"水母没有大脑、心脏和血液，身体大约 95% 是水。它比恐龙还早出现好几亿年。",
               en:"Jellyfish have no brain, heart or blood, and are about 95% water. They predate dinosaurs by hundreds of millions of years." },
  puffer:    { zh:"受威胁时河豚会大口吞水，把自己胀成一个球。多数河豚身上带河豚毒素，比氰化物毒得多。",
               en:"Threatened pufferfish gulp water to balloon up. Most carry tetrodotoxin — far more poisonous than cyanide." },
  turtle:    { zh:"海龟没法把头缩进壳里。沙滩的温度决定孵出来是雄是雌 —— 沙子越暖，雌龟越多。",
               en:"Sea turtles can't pull their heads into their shells. Nest temperature decides sex — warmer sand makes more females." },
  squid:     { zh:"乌贼有三颗心脏，血是蓝色的（靠含铜的血蓝蛋白运氧）。喷墨是给自己留一团假影子好逃走。",
               en:"Squid have three hearts and blue blood — copper-based haemocyanin carries oxygen. Ink leaves a decoy shape to slip away." },
  medium:    { zh:"「黄金鱼」是机台编出来的，现实里没有这种鱼 —— 不过很多鱼的鳞片确实靠反光结构显出金属光。",
               en:"The Golden Fish is an arcade invention. Real fish do get metallic sheens from light-reflecting structures in their scales." },
  big:       { zh:"红色是海水里最先被吸走的颜色，所以深一点的地方，红鱼看上去几乎是黑的 —— 反而更难被发现。",
               en:"Red is the first colour seawater absorbs, so deeper down a red fish looks almost black — better camouflage." },
  sword:     { zh:"剑鱼眼睛旁边有一块特化的肌肉专门给眼和脑加温，所以它冲进冷水层还能看得清。是海里最快的鱼之一。",
               en:"Swordfish have a modified muscle beside the eye that warms eye and brain, keeping vision sharp in cold dives." },
  king:      { zh:"「鱼王」是机台上的角色。真实海里最重的硬骨鱼是翻车鱼，能长到两吨以上。",
               en:"The Fish King is an arcade character. The heaviest real bony fish is the ocean sunfish, topping two tonnes." },
  chest:     { zh:"真沉船宝箱几乎从不是空的 —— 但里面常见的是压舱物、陶罐和铁钉，金银是极少数。",
               en:"Real wreck chests are rarely empty — usually holding ballast, pottery and nails. Gold is the rare exception." },
  angler:    { zh:"只有雌性深海鮟鱇有那盏灯，光来自灯里共生的发光细菌。有些种类的雄鱼会一辈子附在雌鱼身上。",
               en:"Only female deep-sea anglerfish have the lure, lit by symbiotic glowing bacteria." },
  shark:     { zh:"鲨鱼没有一根骨头，骨架整个是软骨。牙齿一辈子不停往前换，有的种类一生能换掉上万颗。",
               en:"Sharks have no bones at all — their whole skeleton is cartilage, and teeth conveyor-belt forward for life." },
  boss:      { zh:"传说里的海怪多半来自真实的大王乌贼 —— 有记录的个体连触腕长约 13 米，2004 年人类才第一次拍到活体。",
               en:"Sea-monster legends mostly trace back to the giant squid — recorded up to ~13 m, first photographed alive in 2004." },
  starfish:  { zh:"海星没有大脑也没有血，靠海水在体内循环。断掉的腕能重新长出来，有些甚至能从一条腕长回整只。",
               en:"Starfish have no brain or blood — seawater circulates instead, and lost arms can regrow." },
  seahorse:  { zh:"海马是雄性怀孕：雌海马把卵产进公海马腹部的育儿袋，由他孵化并生出来。",
               en:"In seahorses the male gets pregnant: the female deposits eggs into his brood pouch to carry and deliver." },
  lobster:   { zh:"龙虾活着的时候多是深褐或蓝绿色 —— 鲜红只有煮熟才会出现，因为高温把包裹红色素的蛋白拆开了。",
               en:"Live lobsters are mostly brown or blue-green; bright red only appears when cooking unfolds the pigment protein." },
  manta:     { zh:"蝠鲼翼展能超过 7 米，却只吃浮游生物。它是极少数能认出镜子里是自己的鱼类之一。",
               en:"Manta rays span over 7 m eating only plankton, and are among the few fish that recognise themselves in a mirror." },
  whale:     { zh:"蓝鲸是地球上出现过的最大动物，比任何恐龙都大；它的叫声能传到几百公里外的同类耳朵里。",
               en:"The blue whale is the largest animal ever known — larger than any dinosaur — with calls carrying hundreds of km." },
  crab:      { zh:"螃蟹横着走是因为腿关节只能前后弯。它们用鳃呼吸，只要鳃还湿着就能在岸上待一阵。",
               en:"Crabs walk sideways because their leg joints hinge only one way; moist gills let them linger ashore." },
  boot:      { zh:"钓上破靴子是钓鱼游戏几十年的老梗了。真实的海底垃圾里，橡胶和塑料确实是常客。",
               en:"The old boot is a decades-old fishing-game joke; real seabed litter often includes rubber and plastic." },
  mine:      { zh:"一战二战布下的水雷，至今仍有一部分留在海底，各国海军还在慢慢清。所以：别钩它。",
               en:"Sea mines from both world wars still rest on seabeds today — navies still clear them. Don't hook it." },
  magnet:    { zh:"磁铁钓鱼是真的爱好（magnet fishing），人们用强力磁铁从河里捞铁器 —— 偶尔真能捞出自行车和保险箱。",
               en:"Magnet fishing is a real hobby — people haul scrap iron, bikes, and occasionally safes from rivers." },
  bighook:   { zh:"钩子越大不等于钓得越多 —— 真钓鱼里钩号要配鱼嘴，钩子过大反而挂不牢。这里就当街机福利。",
               en:"Real hooks must match the fish's mouth size; oversized hooks lose catches. Here it's pure arcade luck." },
  watch:     { zh:"机械表在水下的最大敌人是压力和温差；能防水的表靠的是密封圈，而不是「表壳厚」。",
               en:"Underwater watches rely on precision gaskets rather than thick metal alone to resist pressure." },
  turbo:     { zh:"钓鱼时浮标其实是「信号器」—— 它一沉就说明鱼咬钩了。这里被机台改成了收线加速器。",
               en:"A bobber signals bites in real fishing; here the arcade cabinet turned it into a high-speed winch booster." },
  ink:       { zh:"乌贼墨里的黑色素古代真被当墨水用过，「sepia」（深褐色）这个词就来自乌贼的属名 Sepia。",
               en:"Cuttlefish ink was genuinely used for writing — the color sepia derives from the genus Sepia." },
  oarfish:   { zh:"皇带鱼是现存最长的硬骨鱼，体长可达 10 米以上，平时栖息在深海，很少在海面露面。",
               en:"The giant oarfish is the longest living bony fish (over 10 m), spending most of its life in the deep pelagic zone." },
  narwhal:   { zh:"独角鲸的那根「长角」其实是左犬齿一路长出上唇外，上面布满百万级神经末梢，用来感知水温与盐度。",
               en:"A narwhal's tusk is actually an elongated left canine packed with millions of sensory nerve endings." },
  ghostjelly:{ zh:"深海里许多水母会发出幽蓝的生物荧光，在伸手不见五指的水层用闪光惊吓或引诱猎物。",
               en:"Many deep-sea jellyfish emit eerie bioluminescence to startle predators or lure prey in pitch darkness." },
  magmacrab: { zh:"热液喷口旁生活着雪人蟹与耐热蟹类，在接近沸腾的硫化物泉眼边缘觅食细菌。",
               en:"Hydrothermal vent crabs thrive beside scalding black smokers, grazing on chemosynthetic bacteria." },
  amphora:   { zh:"双耳陶瓮是地中海古沉船最常见的货罐，古人用它装橄榄油、葡萄酒和腌鱼酱。",
               en:"Two-handled amphorae were the shipping containers of antiquity, carrying wine, olive oil, and garum." },
  crown:     { zh:"传说里海盗王丢失的黄金冠冕，只会在沉船残骸与暗流之间偶尔闪过一线金光。",
               en:"A fabled pirate sovereign's gold crown — glinting rarely among sunken armadas and deep trenches." },
};
const factOf = id => { const f = FACTS[id]; return !f ? "" : ((lang === "en" && f.en) ? f.en : f.zh); };

function pill(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function eye(g, x, y, r, look = 1) {
  g.fillStyle = "#fff";
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#14212a";
  g.beginPath(); g.arc(x + r * 0.3 * look, y, Math.max(1.2, r * 0.45), 0, Math.PI * 2); g.fill();
}

function artShard(g, it) {
  const R = 21, tear = (shards % SHARD_MAX);
  g.save();
  g.rotate(Math.sin(it.wob * 0.6) * 0.18);
  g.fillStyle = "#f4dfa8";
  g.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 2;
    const jag = (i + tear) % 3 === 0 ? 0.74 : 1;
    g[i ? "lineTo" : "moveTo"](Math.cos(a) * R * jag, Math.sin(a) * R * jag * 0.92);
  }
  g.closePath(); g.fill();
  g.strokeStyle = "rgba(120,86,32,.55)"; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(-11, 5); g.quadraticCurveTo(-2, -6, 8, 2); g.stroke();
  g.strokeStyle = "#b4451f"; g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(5, -2); g.lineTo(12, 6); g.moveTo(12, -2); g.lineTo(5, 6); g.stroke();
  g.fillStyle = "rgba(120,86,32,.4)";
  for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(-9 + i * 5, -7 + (i % 2) * 4, 1.5, 0, Math.PI * 2); g.fill(); }
  g.restore();
}

function artStarfish(g) {
  const R = 20;
  g.fillStyle = "#ff8f6b";
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const r = i % 2 ? R * 0.42 : R;
    g[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
  }
  g.closePath(); g.fill();
  g.fillStyle = "rgba(255,255,255,.35)";
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + i * Math.PI * 2 / 5;
    g.beginPath(); g.arc(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, 2.2, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = "rgba(0,0,0,.18)";
  g.beginPath(); g.arc(0, 0, 3.4, 0, Math.PI * 2); g.fill();
}

function artSeahorse(g, it) {
  g.save();
  g.rotate(Math.sin(it.wob) * 0.12);
  g.fillStyle = "#ffc65c";
  g.beginPath();
  g.moveTo(2, -22);
  g.quadraticCurveTo(13, -18, 9, -6);
  g.quadraticCurveTo(4, 6, 7, 16);
  g.quadraticCurveTo(9, 24, 1, 22);
  g.quadraticCurveTo(4, 14, 0, 6);
  g.quadraticCurveTo(-5, -4, -4, -14);
  g.quadraticCurveTo(-4, -22, 2, -22);
  g.fill();
  g.beginPath(); g.moveTo(2, -22); g.lineTo(13, -24); g.lineTo(3, -17); g.closePath(); g.fill();
  g.strokeStyle = "#e09a2a"; g.lineWidth = 1.4;
  for (let i = 0; i < 5; i++) {
    const y = -16 + i * 7;
    g.beginPath(); g.moveTo(-3 + i * 0.6, y); g.lineTo(-8 + i * 0.4, y + 2); g.stroke();
  }
  g.fillStyle = "rgba(255,255,255,.5)";
  g.beginPath(); g.ellipse(4, 2, 3.4, 7, 0.2, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#3a2a12";
  g.beginPath(); g.arc(3.5, -19, 1.9, 0, Math.PI * 2); g.fill();
  g.restore();
}

function artLobster(g, it, magma = false) {
  const c = Math.sin(it.t * 5) * 0.22;
  const colDark = magma ? "#a1220e" : "#c8451f";
  const colMid  = magma ? "#d93b18" : "#d4502a";
  const colMain = magma ? "#ff6824" : "#e2603a";
  g.strokeStyle = colDark; g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(16, -3); g.quadraticCurveTo(30, -12, 36, -22);
  g.moveTo(16, 1);  g.quadraticCurveTo(32, -2, 40, -8);
  g.stroke();
  g.fillStyle = colMid;
  for (const sgn of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      g.save();
      g.translate(2 - i * 8, 6 * sgn);
      g.rotate(sgn * (0.5 + i * 0.14) + Math.sin(it.t * 6 + i) * 0.12);
      g.fillRect(0, -1.4, 13, 2.8);
      g.restore();
    }
  }
  g.fillStyle = colMain;
  for (let i = 0; i < 4; i++) {
    g.beginPath(); g.ellipse(-8 - i * 5, 0, 6.5 - i * 0.7, 8.5 - i * 1.2, 0, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = colDark;
  g.beginPath(); g.moveTo(-27, 0); g.lineTo(-36, -8); g.lineTo(-33, 0); g.lineTo(-36, 8); g.closePath(); g.fill();
  g.fillStyle = colMain;
  g.beginPath(); g.ellipse(4, 0, 14, 10, 0, 0, Math.PI * 2); g.fill();
  for (const sgn of [-1, 1]) {
    g.save();
    g.translate(15, 7 * sgn);
    g.rotate(sgn * (0.35 + c));
    g.fillStyle = colMid;
    g.beginPath(); g.ellipse(6, 0, 9, 5.5, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(12, -3); g.lineTo(23, -5 - c * 8); g.lineTo(13, 0); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(12, 3);  g.lineTo(23, 5 + c * 8);  g.lineTo(13, 0); g.closePath(); g.fill();
    g.restore();
  }
  g.fillStyle = magma ? "#ffd24a" : "#2b1408";
  g.beginPath(); g.arc(12, -4, 2, 0, Math.PI * 2); g.arc(12, 4, 2, 0, Math.PI * 2); g.fill();
}

function artManta(g, it) {
  const f = Math.sin(it.wob * 0.9);
  g.fillStyle = "#4a6b86";
  g.beginPath();
  g.moveTo(26, 0);
  g.quadraticCurveTo(6, -10, -30, -18 - f * 8);
  g.quadraticCurveTo(-14, -2, -34, 2);
  g.quadraticCurveTo(-14, 4, -30, 18 + f * 8);
  g.quadraticCurveTo(6, 10, 26, 0);
  g.fill();
  g.fillStyle = "rgba(255,255,255,.22)";
  g.beginPath(); g.ellipse(0, -6, 9, 4, -0.3, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(0, 6, 9, 4, 0.3, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#4a6b86"; g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(-32, 0); g.quadraticCurveTo(-48, f * 5, -60, f * 9); g.stroke();
  g.fillStyle = "#3a556c";
  g.beginPath(); g.moveTo(24, -4); g.lineTo(34, -8); g.lineTo(25, -1); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(24, 4);  g.lineTo(34, 8);  g.lineTo(25, 1);  g.closePath(); g.fill();
  g.fillStyle = "#0f1c26";
  g.beginPath(); g.arc(22, -5, 2.2, 0, Math.PI * 2); g.fill();
}

function artWhale(g, it) {
  const L = 200, hh = 44, sw = Math.sin(it.wob * 0.5) * 9;
  g.fillStyle = "#4c6d8a";
  g.beginPath();
  g.moveTo(-L * 0.40, 0);
  g.quadraticCurveTo(-L * 0.50, -6, -L * 0.56, -hh * 0.62 + sw);
  g.quadraticCurveTo(-L * 0.44, -hh * 0.12, -L * 0.56, hh * 0.62 + sw);
  g.quadraticCurveTo(-L * 0.50, 6, -L * 0.40, 0);
  g.fill();
  g.beginPath();
  g.moveTo(L * 0.02, hh * 0.42);
  g.quadraticCurveTo(-L * 0.06, hh * 0.95, -L * 0.16, hh * 0.72);
  g.quadraticCurveTo(-L * 0.06, hh * 0.42, L * 0.02, hh * 0.42);
  g.fill();
  g.fillStyle = "#5d80a0";
  g.beginPath();
  g.moveTo(L * 0.46, 0);
  g.quadraticCurveTo(L * 0.34, -hh * 0.86, L * 0.02, -hh * 0.9);
  g.quadraticCurveTo(-L * 0.26, -hh * 0.82, -L * 0.40, 0);
  g.quadraticCurveTo(-L * 0.26, hh * 0.86, L * 0.02, hh * 0.94);
  g.quadraticCurveTo(L * 0.34, hh * 0.9, L * 0.46, 0);
  g.fill();
  g.fillStyle = "rgba(233,245,252,.85)";
  g.beginPath();
  g.moveTo(L * 0.4, hh * 0.16);
  g.quadraticCurveTo(L * 0.1, hh * 0.92, -L * 0.2, hh * 0.55);
  g.quadraticCurveTo(L * 0.08, hh * 0.44, L * 0.4, hh * 0.16);
  g.fill();
  g.strokeStyle = "rgba(90,130,160,.5)"; g.lineWidth = 1.6;
  for (let i = 0; i < 6; i++) {
    const x = L * 0.3 - i * L * 0.075;
    g.beginPath(); g.moveTo(x, hh * 0.3); g.quadraticCurveTo(x - 6, hh * 0.55, x - 10, hh * 0.68); g.stroke();
  }
  g.fillStyle = "#3d5e7a";
  g.beginPath(); g.moveTo(-L * 0.16, -hh * 0.78); g.lineTo(-L * 0.08, -hh * 1.12); g.lineTo(-L * 0.02, -hh * 0.8); g.closePath(); g.fill();
  g.strokeStyle = "#22384a"; g.lineWidth = 2.4;
  g.beginPath(); g.moveTo(L * 0.46, hh * 0.08); g.quadraticCurveTo(L * 0.3, hh * 0.3, L * 0.14, hh * 0.28); g.stroke();
  g.fillStyle = "#fff"; g.beginPath(); g.arc(L * 0.3, -hh * 0.22, 4.4, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#10202c"; g.beginPath(); g.arc(L * 0.31, -hh * 0.22, 2.4, 0, Math.PI * 2); g.fill();
  if (Math.sin(it.t * 1.3) > 0.93) {
    g.fillStyle = "rgba(220,245,255,.6)";
    for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(-L * 0.02, -hh * 0.95 - i * 9, 3 - i * 0.6, 0, Math.PI * 2); g.fill(); }
  }
}

function artShark(g, it) {
  const k = it.kind, grow = 1 + (it.meals || 0) * 0.055;
  g.scale(grow, grow);
  const L = k.len, hh = L * 0.23, sw = Math.sin(it.wob * 0.8) * (L * 0.05);
  g.fillStyle = k.fin;
  g.beginPath(); g.moveTo(-L * 0.42, 0); g.lineTo(-L * 0.66, -hh * 1.5 + sw); g.quadraticCurveTo(-L * 0.56, 0, -L * 0.66, hh * 1.2 + sw); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(-L * 0.02, -hh * 0.9); g.lineTo(L * 0.10, -hh * 2.25); g.lineTo(L * 0.20, -hh * 0.85); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(L * 0.10, hh * 0.5); g.lineTo(L * 0.02, hh * 1.7); g.lineTo(L * 0.24, hh * 0.7); g.closePath(); g.fill();
  g.fillStyle = k.color;
  g.beginPath();
  g.moveTo(L * 0.5, 0);
  g.quadraticCurveTo(L * 0.22, -hh * 1.05, -L * 0.16, -hh * 0.72);
  g.quadraticCurveTo(-L * 0.34, -hh * 0.4, -L * 0.42, 0);
  g.quadraticCurveTo(-L * 0.34, hh * 0.4, -L * 0.16, hh * 0.72);
  g.quadraticCurveTo(L * 0.22, hh * 1.05, L * 0.5, 0);
  g.fill();
  g.fillStyle = "rgba(255,255,255,.82)";
  g.beginPath(); g.moveTo(L * 0.42, hh * 0.16); g.quadraticCurveTo(L * 0.1, hh * 1.0, -L * 0.16, hh * 0.66); g.quadraticCurveTo(L * 0.1, hh * 0.4, L * 0.42, hh * 0.16); g.fill();
  g.strokeStyle = "rgba(0,0,0,.22)"; g.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) { const gx = L * 0.2 - i * L * 0.045; g.beginPath(); g.moveTo(gx, -hh * 0.42); g.lineTo(gx - L * 0.015, hh * 0.28); g.stroke(); }
  const open = it.chomp > 0 ? hh * 0.62 : hh * 0.16;
  g.strokeStyle = "#2b3946"; g.lineWidth = 2;
  g.beginPath(); g.moveTo(L * 0.5, hh * 0.02); g.quadraticCurveTo(L * 0.36, open, L * 0.2, open * 0.75); g.stroke();
  g.fillStyle = "#fff";
  for (let i = 0; i < 5; i++) {
    const tx = L * 0.46 - i * L * 0.055, ty = hh * 0.05 + open * 0.35 * (i / 5 + 0.3);
    g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx - 2.4, ty + 4.2); g.lineTo(tx + 2.4, ty + 4.2); g.closePath(); g.fill();
  }
  g.fillStyle = "#fff"; g.beginPath(); g.arc(L * 0.3, -hh * 0.28, 3.6, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#10202c"; g.beginPath(); g.arc(L * 0.31, -hh * 0.28, 2, 0, Math.PI * 2); g.fill();
}

function artFish(g, it) {
  const k = it.kind, L = k.len, hh = L * 0.3, tw = Math.sin(it.wob) * (L * 0.07);
  g.fillStyle = k.fin;
  g.beginPath(); g.moveTo(-L * 0.44, 0); g.lineTo(-L * 0.74, -hh * 0.8 + tw); g.lineTo(-L * 0.74, hh * 0.8 + tw); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(-L * 0.1, -hh * 0.85); g.lineTo(L * 0.05, -hh * 1.55); g.lineTo(L * 0.22, -hh * 0.8); g.closePath(); g.fill();
  g.fillStyle = k.color;
  g.beginPath(); g.ellipse(0, 0, L * 0.47, hh, 0, 0, Math.PI * 2); g.fill();
  if (k.stripe) {
    g.save();
    g.beginPath(); g.ellipse(0, 0, L * 0.47, hh, 0, 0, Math.PI * 2); g.clip();
    g.fillStyle = "#fff"; g.fillRect(-L * 0.26, -hh, L * 0.1, hh * 2); g.fillRect(L * 0.06, -hh, L * 0.09, hh * 2);
    g.restore();
  } else {
    g.fillStyle = "rgba(255,255,255,.2)";
    g.beginPath(); g.ellipse(-L * 0.05, hh * 0.34, L * 0.3, hh * 0.34, 0, 0, Math.PI * 2); g.fill();
  }
  eye(g, L * 0.28, -hh * 0.22, Math.max(2.6, L * 0.055));
  if (k.crown) {
    g.fillStyle = "#ffb703";
    g.beginPath();
    g.moveTo(L * 0.12, -hh * 0.92); g.lineTo(L * 0.18, -hh * 1.5);
    g.lineTo(L * 0.26, -hh * 1.05); g.lineTo(L * 0.34, -hh * 1.55);
    g.lineTo(L * 0.4, -hh * 0.8); g.closePath(); g.fill();
  }
}

function artSword(g, it) {
  const tw = Math.sin(it.wob) * 5;
  g.fillStyle = "#3f7fa8";
  g.beginPath(); g.moveTo(-46, 0); g.lineTo(-66, -16 + tw); g.lineTo(-58, 0); g.lineTo(-66, 16 + tw); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(-16, -12); g.lineTo(-4, -34); g.lineTo(10, -11); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(-6, 10); g.lineTo(-14, 24); g.lineTo(6, 11); g.closePath(); g.fill();
  g.fillStyle = "#5aa7d2"; g.beginPath(); g.ellipse(-8, 0, 44, 15, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(255,255,255,.22)"; g.beginPath(); g.ellipse(-10, 6, 30, 5, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#d8e6ee"; g.lineWidth = 5; g.beginPath(); g.moveTo(34, -1); g.lineTo(66, -3); g.stroke();
  eye(g, 24, -4, 3.4);
}

function artAngler(g, it) {
  const glow = 0.6 + Math.sin(it.t * 4) * 0.4, lx = 30, ly = -34 + Math.sin(it.t * 2) * 3;
  g.fillStyle = `rgba(255,236,140,${0.18 * glow})`; g.beginPath(); g.arc(lx, ly, 30, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#2b3a45"; g.lineWidth = 3; g.beginPath(); g.moveTo(6, -22); g.quadraticCurveTo(24, -40, lx, ly); g.stroke();
  g.fillStyle = "#fff4b0"; g.beginPath(); g.arc(lx, ly, 7, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#243642"; g.beginPath(); g.moveTo(-30, 0); g.lineTo(-48, -14); g.lineTo(-48, 14); g.closePath(); g.fill();
  g.fillStyle = "#33505f"; g.beginPath(); g.ellipse(0, 0, 36, 26, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#1b2b35"; g.beginPath(); g.moveTo(4, 2); g.quadraticCurveTo(28, -6, 34, 10); g.quadraticCurveTo(20, 20, 4, 2); g.closePath(); g.fill();
  g.fillStyle = "#fff";
  for (let i = 0; i < 4; i++) { const bx = 8 + i * 7; g.beginPath(); g.moveTo(bx, 2); g.lineTo(bx + 5, 2); g.lineTo(bx + 2, 12); g.closePath(); g.fill(); }
  g.fillStyle = "#ffd24a"; g.beginPath(); g.arc(10, -8, 4.5, 0, Math.PI * 2); g.fill();
}

function artBoss(g, it) {
  const L = 190, hh = 57, tw = Math.sin(it.wob) * 12;
  g.fillStyle = "#0e1b26";
  g.beginPath(); g.moveTo(-L * 0.42, 0); g.lineTo(-L * 0.72, -hh * 0.9 + tw); g.lineTo(-L * 0.72, hh * 0.9 + tw); g.closePath(); g.fill();
  g.beginPath();
  for (let i = 0; i < 4; i++) { const x = -L * 0.2 + i * 26; g.moveTo(x, -hh * 0.8); g.lineTo(x + 10, -hh * 1.45); g.lineTo(x + 22, -hh * 0.75); }
  g.closePath(); g.fill();
  g.fillStyle = "#20303f"; g.beginPath(); g.ellipse(0, 0, L * 0.46, hh, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(255,255,255,.08)"; g.beginPath(); g.ellipse(-8, hh * 0.35, L * 0.3, hh * 0.3, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#fff";
  for (let i = 0; i < 5; i++) { const bx = 8 + i * 15; g.beginPath(); g.moveTo(bx, 10); g.lineTo(bx + 8, 10); g.lineTo(bx + 4, 36); g.closePath(); g.fill(); }
  g.fillStyle = "rgba(255,77,77,.25)"; g.beginPath(); g.arc(L * 0.3, -hh * 0.3, 17, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#ff4d4d"; g.beginPath(); g.arc(L * 0.3, -hh * 0.3, 8, 0, Math.PI * 2); g.fill();
}

function artSquid(g, it) {
  const wig = Math.sin(it.t * 5);
  g.strokeStyle = "#c65a86"; g.lineCap = "round";
  for (let i = 0; i < 6; i++) {
    const oy = -13 + i * 5.2, sw = 1 + Math.sin(it.t * 4 + i);
    g.lineWidth = i === 0 || i === 5 ? 4.5 : 3;
    const len = i === 0 || i === 5 ? 62 : 48;
    g.beginPath(); g.moveTo(14, oy * 0.55); g.quadraticCurveTo(14 + len * 0.55, oy * 0.8 + sw * 6, 14 + len, oy * 1.6 + sw * 9); g.stroke();
  }
  g.lineCap = "butt";
  g.fillStyle = "#a8446e";
  g.beginPath(); g.moveTo(-26, -8); g.lineTo(-48, -22 + wig * 4); g.lineTo(-30, 0); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(-26, 8);  g.lineTo(-48, 22 - wig * 4);  g.lineTo(-30, 0); g.closePath(); g.fill();
  g.fillStyle = "#d4699a"; g.beginPath(); g.ellipse(0, 0, 32, 20, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(255,255,255,.22)"; g.beginPath(); g.ellipse(-6, 6, 20, 6, 0, 0, Math.PI * 2); g.fill();
  eye(g, 16, -4, 5.5);
}

function artTurtle(g, it) {
  const p = Math.sin(it.t * 3) * 0.5;
  g.fillStyle = "#3f8f6f";
  g.save(); g.translate(12, -14); g.rotate(-0.5 + p); g.beginPath(); g.ellipse(0, 0, 17, 8, 0, 0, Math.PI * 2); g.fill(); g.restore();
  g.save(); g.translate(12, 14);  g.rotate(0.5 - p);  g.beginPath(); g.ellipse(0, 0, 17, 8, 0, 0, Math.PI * 2); g.fill(); g.restore();
  g.beginPath(); g.ellipse(-26, 10, 11, 6, 0.6, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#4fa87f"; g.beginPath(); g.ellipse(30, 0, 13, 10, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#2f6b52"; g.beginPath(); g.ellipse(0, 0, 30, 22, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#3f8f6f"; g.beginPath(); g.ellipse(0, 0, 20, 14, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#2f6b52";
  [[-12, -6], [0, -9], [12, -5], [-8, 7], [6, 8]].forEach(([sx, sy]) => { g.beginPath(); g.ellipse(sx, sy, 5.5, 4.5, 0, 0, Math.PI * 2); g.fill(); });
  eye(g, 35, -3, 3.2);
}

function artJelly(g, it, ghost = false) {
  const pulse = 1 + Math.sin(it.t * 2.2) * 0.12;
  g.save();
  g.scale(pulse, 1 / pulse);
  g.fillStyle = ghost ? "rgba(110,240,255,.32)" : "rgba(198,150,255,.30)";
  g.beginPath(); g.arc(0, 0, 32, 0, Math.PI * 2); g.fill();
  g.fillStyle = ghost ? "rgba(155,250,255,.88)" : "rgba(214,170,255,.85)";
  g.beginPath(); g.ellipse(0, 0, 22, 18, 0, Math.PI, 0); g.fill();
  g.fillStyle = "rgba(255,255,255,.4)"; g.beginPath(); g.ellipse(-7, -6, 7, 5, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = ghost ? "rgba(170,250,255,.95)" : "rgba(226,190,255,.9)";
  g.lineWidth = 2.6;
  for (let i = 0; i < 5; i++) {
    const x = -16 + i * 8;
    g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + Math.sin(it.t * 3 + i) * 8, 16, x + Math.sin(it.t * 3 + i) * 5, 32); g.stroke();
  }
  g.restore();
}

function artPuffer(g, it) {
  const r = 22 + Math.sin(it.t * 2) * 2;
  g.fillStyle = "#c9a227";
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    g.beginPath(); g.moveTo(Math.cos(a - 0.1) * r, Math.sin(a - 0.1) * r); g.lineTo(Math.cos(a) * (r + 9), Math.sin(a) * (r + 9)); g.lineTo(Math.cos(a + 0.1) * r, Math.sin(a + 0.1) * r); g.closePath(); g.fill();
  }
  g.fillStyle = "#8bd3a0"; g.beginPath(); g.moveTo(-r, 0); g.lineTo(-r - 14, -9); g.lineTo(-r - 14, 9); g.closePath(); g.fill();
  g.fillStyle = "#f2e07a"; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(255,255,255,.3)"; g.beginPath(); g.ellipse(-3, 8, r * 0.6, r * 0.3, 0, 0, Math.PI * 2); g.fill();
  eye(g, 11, -6, 5);
  g.strokeStyle = "#a8863a"; g.lineWidth = 2; g.beginPath(); g.arc(16, 6, 5, -0.6, 0.9); g.stroke();
}

function artCrab(g, it, magma = false) {
  const wig = Math.sin(it.t * 6) * 3;
  g.strokeStyle = magma ? "#8f1b0e" : "#b83b2a"; g.lineWidth = 3.5;
  for (let i = 0; i < 3; i++) {
    for (const s of [-1, 1]) {
      g.beginPath(); g.moveTo(s * (6 + i * 7), 6); g.lineTo(s * (14 + i * 8), 16 + (i % 2 ? wig : -wig)); g.stroke();
    }
  }
  g.fillStyle = magma ? "#e8451e" : "#d9482f";
  for (const s of [-1, 1]) {
    g.save(); g.translate(s * 22, -4); g.rotate(s * (0.5 + Math.sin(it.t * 4) * 0.2));
    g.beginPath(); g.ellipse(0, 0, 10, 7, 0, 0, Math.PI * 2); g.fill(); g.restore();
  }
  g.fillStyle = magma ? "#ff7729" : "#e85a3c";
  g.beginPath(); g.ellipse(0, 0, 20, 14, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = magma ? "rgba(255,220,90,.45)" : "rgba(255,255,255,.25)";
  g.beginPath(); g.ellipse(-5, -4, 9, 5, 0, 0, Math.PI * 2); g.fill();
  eye(g, -6, -12, 4); eye(g, 6, -12, 4);
}

function artCoin(g, it) {
  const s = Math.abs(Math.cos(it.t * 2.4));
  g.fillStyle = "rgba(255,210,74,.18)"; g.beginPath(); g.arc(0, 0, 21, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#e9a821"; g.beginPath(); g.ellipse(0, 0, 13 * (0.25 + s * 0.75), 13, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#ffd24a"; g.beginPath(); g.ellipse(0, 0, 13 * (0.15 + s * 0.55), 9.6, 0, 0, Math.PI * 2); g.fill();
}

function artChest(g, it) {
  const glow = 0.5 + Math.sin(it.t * 5) * 0.3;
  g.fillStyle = `rgba(255,210,74,${0.16 * glow})`; g.beginPath(); g.arc(0, 0, 40, 0, Math.PI * 2); g.fill();
  g.translate(0, Math.sin(it.t * 2) * 2);
  g.fillStyle = "#7a4c1c"; g.fillRect(-24, -8, 48, 24);
  g.fillStyle = "#c98b3a"; g.beginPath(); g.moveTo(-24, -8); g.quadraticCurveTo(0, -34, 24, -8); g.closePath(); g.fill();
  g.fillStyle = "#ffd24a"; g.fillRect(-26, -11, 52, 5); g.fillRect(-5, -5, 10, 17);
}

function artBoot(g, it) {
  g.rotate(Math.sin(it.t * 1.6) * 0.12);
  g.fillStyle = "#4a3b32"; pill(g, -10, -24, 20, 30, 5); g.fill();
  g.fillStyle = "#5c4a3f"; g.beginPath(); g.moveTo(-10, -2); g.lineTo(24, 4); g.quadraticCurveTo(28, 14, 18, 14); g.lineTo(-10, 14); g.closePath(); g.fill();
  g.fillStyle = "#2f2621"; g.fillRect(-11, 12, 37, 5);
  g.fillStyle = "rgba(255,255,255,.12)"; pill(g, -6, -20, 7, 16, 3); g.fill();
  g.strokeStyle = "#7d8b93"; g.lineWidth = 2; g.beginPath(); g.moveTo(6, -22); g.quadraticCurveTo(16, -14, 10, -4); g.stroke();
}

function artMine(g, it) {
  const blink = 0.5 + Math.sin(it.t * 6) * 0.5;
  g.fillStyle = `rgba(255,80,60,${0.10 + blink * 0.12})`; g.beginPath(); g.arc(0, 0, 34, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#8d9aa3"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 18); g.quadraticCurveTo(Math.sin(it.t) * 6, 34, 0, 46); g.stroke();
  g.fillStyle = "#2c3a44";
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + it.t * 0.3;
    g.beginPath(); g.moveTo(Math.cos(a - 0.12) * 16, Math.sin(a - 0.12) * 16); g.lineTo(Math.cos(a) * 26, Math.sin(a) * 26); g.lineTo(Math.cos(a + 0.12) * 16, Math.sin(a + 0.12) * 16); g.closePath(); g.fill();
  }
  g.fillStyle = "#3b4c58"; g.beginPath(); g.arc(0, 0, 17, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(255,255,255,.16)"; g.beginPath(); g.arc(-5, -5, 6, 0, Math.PI * 2); g.fill();
  g.fillStyle = `rgba(255,70,60,${0.45 + blink * 0.55})`; g.beginPath(); g.arc(0, 0, 6, 0, Math.PI * 2); g.fill();
}

function artMagnet(g, it) {
  const glow = 0.5 + Math.sin(it.t * 4) * 0.5;
  g.fillStyle = `rgba(155,231,255,${0.12 + glow * 0.1})`; g.beginPath(); g.arc(0, 0, 28, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#d9433a"; g.lineWidth = 9; g.beginPath(); g.arc(0, 2, 12, Math.PI, 0); g.stroke();
  g.fillStyle = "#dfe9f0"; g.fillRect(-17, 2, 9, 11); g.fillRect(8, 2, 9, 11);
}

function artBighook(g, it) {
  const glow = 0.5 + Math.sin(it.t * 4) * 0.5;
  g.fillStyle = `rgba(155,231,255,${0.12 + glow * 0.1})`; g.beginPath(); g.arc(0, 0, 28, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#e2ecf2"; g.lineWidth = 5; g.lineCap = "round";
  g.beginPath(); g.moveTo(2, -16); g.lineTo(2, 4); g.arc(-5, 4, 7, 0, Math.PI * 0.85); g.stroke();
  g.beginPath(); g.moveTo(-6, -16); g.lineTo(10, -16); g.stroke();
}

function artWatch(g, it) {
  const glow = 0.5 + Math.sin(it.t * 4) * 0.5;
  g.fillStyle = `rgba(139,245,168,${0.12 + glow * 0.12})`; g.beginPath(); g.arc(0, 0, 28, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#d9a521"; g.beginPath(); g.arc(0, 2, 15, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#f4e6c0"; g.beginPath(); g.arc(0, 2, 11, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#d9a521"; g.fillRect(-3, -17, 6, 5);
  g.strokeStyle = "#5a3a10"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 2); g.lineTo(0, -5); g.moveTo(0, 2); g.lineTo(Math.cos(it.t) * 6, 2 + Math.sin(it.t) * 6); g.stroke();
}

function artTurbo(g, it) {
  const glow = 0.5 + Math.sin(it.t * 5) * 0.5;
  g.fillStyle = `rgba(255,210,74,${0.14 + glow * 0.12})`; g.beginPath(); g.arc(0, 0, 28, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#e2574c"; g.beginPath(); g.arc(0, 0, 14, Math.PI, 0); g.fill();
  g.fillStyle = "#f2f2f2"; g.beginPath(); g.arc(0, 0, 14, 0, Math.PI); g.fill();
  g.fillStyle = "#ffd24a"; g.beginPath(); g.moveTo(-4, -8); g.lineTo(4, -1); g.lineTo(0, -1); g.lineTo(5, 9); g.lineTo(-3, 1); g.lineTo(1, 1); g.closePath(); g.fill();
}

function artInk(g, it) {
  const p = 1 + Math.sin(it.t * 3) * 0.08;
  g.scale(p, p);
  g.fillStyle = "rgba(198,162,255,.18)"; g.beginPath(); g.arc(0, 0, 28, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#2a2340"; g.beginPath(); g.ellipse(0, 0, 16, 13, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#4b3f6b"; g.beginPath(); g.ellipse(-4, -4, 7, 5, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#2a2340"; g.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    g.beginPath(); g.moveTo(-8 + i * 8, 10); g.quadraticCurveTo(-8 + i * 8 + Math.sin(it.t * 4 + i) * 5, 20, -8 + i * 8, 26); g.stroke();
  }
}

// ── Phase 2 新增 6 种稀有物种与宝藏古物 ──
function artOarfish(g, it) {
  // 皇带鱼：长条波浪银身 + 朱红背鳍
  g.strokeStyle = "#d9e8f2"; g.lineWidth = 14; g.lineCap = "round";
  g.beginPath();
  for (let i = -3; i <= 3; i++) {
    const x = i * 24, y = Math.sin(it.wob * 1.4 + i * 0.9) * 8;
    i === -3 ? g.moveTo(x, y) : g.lineTo(x, y);
  }
  g.stroke();
  g.strokeStyle = "#e84a3c"; g.lineWidth = 5;
  g.beginPath();
  for (let i = -3; i <= 3; i++) {
    const x = i * 24, y = Math.sin(it.wob * 1.4 + i * 0.9) * 8 - 8;
    i === -3 ? g.moveTo(x, y) : g.lineTo(x, y);
  }
  g.stroke();
  g.fillStyle = "#e84a3c";
  g.beginPath(); g.moveTo(68, -6); g.lineTo(82, -26); g.lineTo(74, -4); g.closePath(); g.fill();
  eye(g, 64, Math.sin(it.wob * 1.4 + 2.7) * 8 - 1, 3.2);
}

function artNarwhal(g, it) {
  const sw = Math.sin(it.wob * 0.7) * 5;
  g.fillStyle = "#6c8ba3";
  g.beginPath(); g.moveTo(-40, 0); g.lineTo(-64, -15 + sw); g.lineTo(-56, 0); g.lineTo(-64, 15 + sw); g.closePath(); g.fill();
  g.fillStyle = "#8aa7bd";
  g.beginPath(); g.ellipse(-2, 0, 44, 20, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "rgba(235,246,255,.85)";
  g.beginPath(); g.ellipse(0, 8, 30, 9, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#f4dfa8"; g.lineWidth = 4.5; g.lineCap = "round";
  g.beginPath(); g.moveTo(38, -2); g.lineTo(82, -6); g.stroke();
  eye(g, 26, -5, 3.3);
}

function artGhostJelly(g, it) { artJelly(g, it, true); }
function artMagmaCrab(g, it)  { artCrab(g, it, true); }

function artAmphora(g, it) {
  g.save();
  g.rotate(Math.sin(it.t * 1.5) * 0.1);
  g.fillStyle = "rgba(255,210,74,.14)"; g.beginPath(); g.arc(0, 0, 30, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#b9673c"; g.lineWidth = 4;
  g.beginPath(); g.arc(-13, -8, 7, Math.PI * 0.4, Math.PI * 1.6); g.stroke();
  g.beginPath(); g.arc(13, -8, 7, -Math.PI * 0.6, Math.PI * 0.6); g.stroke();
  g.fillStyle = "#c97446";
  g.beginPath(); g.ellipse(0, 4, 14, 18, 0, 0, Math.PI * 2); g.fill();
  g.fillRect(-7, -20, 14, 12);
  g.fillStyle = "#e08b5a"; g.fillRect(-10, -23, 20, 4);
  g.fillStyle = "#ffd24a"; g.fillRect(-10, 2, 20, 3);
  g.restore();
}

function artCrown(g, it) {
  const glow = 0.55 + Math.sin(it.t * 5) * 0.35;
  g.fillStyle = `rgba(255,220,90,${0.25 * glow})`; g.beginPath(); g.arc(0, 0, 32, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#ffd24a";
  g.beginPath();
  g.moveTo(-18, 12); g.lineTo(-20, -10); g.lineTo(-8, 2); g.lineTo(0, -16);
  g.lineTo(8, 2); g.lineTo(20, -10); g.lineTo(18, 12); g.closePath(); g.fill();
  g.fillStyle = "#d9433a"; g.beginPath(); g.arc(0, 4, 3.5, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#58b8ff";
  g.beginPath(); g.arc(-11, 5, 2.6, 0, Math.PI * 2); g.arc(11, 5, 2.6, 0, Math.PI * 2); g.fill();
}

const ART = {
  shard:artShard, shark:artShark, whale:artWhale, manta:artManta, lobster:artLobster,
  seahorse:artSeahorse, starfish:artStarfish, ink:artInk, magnet:artMagnet, bighook:artBighook,
  watch:artWatch, turbo:artTurbo, boot:artBoot, mine:artMine, fish:artFish, sword:artSword,
  angler:artAngler, boss:artBoss, squid:artSquid, turtle:artTurtle, jelly:artJelly,
  puffer:artPuffer, crab:artCrab, coin:artCoin, chest:artChest,
  oarfish:artOarfish, narwhal:artNarwhal, ghostjelly:artGhostJelly, magmacrab:artMagmaCrab,
  amphora:artAmphora, crown:artCrown,
};

function drawShipWithSkin(g, x, y, skinId) {
  const skin = SKINS.find(s => s.id === skinId) || SKINS[0];
  g.save();
  g.translate(x, y);
  if (skin.glow) {
    g.fillStyle = skin.glow;
    g.beginPath(); g.ellipse(0, -10, 74, 28, 0, 0, Math.PI * 2); g.fill();
  }
  g.strokeStyle = "#4a2c12"; g.lineWidth = 5;
  g.beginPath(); g.moveTo(-14, -14); g.lineTo(-14, -122); g.stroke();
  g.fillStyle = skin.sail;
  g.beginPath(); g.moveTo(-14, -112); g.quadraticCurveTo(46, -92, -14, -62); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(-14, -58);  g.quadraticCurveTo(40, -42, -14, -20); g.closePath(); g.fill();
  g.fillStyle = skin.flag; g.fillRect(-14, -138, 34, 18);
  g.fillStyle = "#fff";
  g.beginPath(); g.arc(1, -130, 5, 0, Math.PI * 2); g.fill();
  g.fillRect(-3, -125, 8, 3);

  g.fillStyle = skin.hull;
  g.beginPath();
  g.moveTo(-62, -14); g.lineTo(66, -14);
  g.quadraticCurveTo(40, 20, 0, 20); g.quadraticCurveTo(-40, 20, -62, -14);
  g.closePath(); g.fill();
  g.fillStyle = skin.trim; g.fillRect(-62, -19, 128, 6);
  g.fillStyle = "rgba(255,210,74,.85)";
  for (let i = 0; i < 4; i++) g.fillRect(-42 + i * 24, -10, 10, 7);

  g.fillStyle = "#f2d0a4"; g.beginPath(); g.arc(26, -38, 8, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#c0392b"; g.fillRect(19, -31, 15, 17);
  g.fillStyle = "#111";
  g.beginPath(); g.moveTo(15, -43); g.lineTo(37, -43); g.lineTo(26, -52); g.closePath(); g.fill();
  g.strokeStyle = "#e9dcbe"; g.lineWidth = 3.5;
  g.beginPath(); g.moveTo(30, -30); g.lineTo(62, -88); g.stroke();
  g.restore();
}
