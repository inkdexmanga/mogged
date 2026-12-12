/* MOGGED offline coach: builds blueprints, plans and coach answers from a built-in knowledge base and the user's quiz answers.
   Used when the site has no cloud AI (or it's busy). Same output shapes as the cloud versions. Safe, non-invasive advice only. */
{
const S = M.S;
const pick = (arr, n) => arr.filter(Boolean).slice(0, n);
const has = (arr, ...xs) => (arr||[]).some(v => xs.some(x => String(v).toLowerCase().includes(x.toLowerCase())));
const texKey = t => !t ? 'unknown' : /coily|4/i.test(t) ? 'coily' : /curly|3/i.test(t) ? 'curly' : /wavy|2/i.test(t) ? 'wavy' : /straight|1/i.test(t) ? 'straight' : /little|no hair/i.test(t) ? 'none' : 'unknown';
const textured = k => k==='coily' || k==='curly';

/* ---------- hair knowledge ---------- */
const HAIR_CARE = {
  coily:{now:'Coily hair (4A-4C) is the most fragile texture: it needs moisture locked in and as little friction and heat as possible.', tips:['Use the LOC or LCO method on damp hair: water-based leave-in, oil, then cream.','Wash every 7-10 days with a sulfate-free shampoo; co-wash or rinse in between if your scalp needs it.','Detangle only when damp and conditioned, with fingers or a wide-tooth comb, ends first.','Sleep on satin or silk (bonnet, durag or pillowcase) to stop breakage and keep moisture.','Low-manipulation and protective styles help you retain length.'], avoid:['Heat without a heat protectant','Tight styles that pull your edges','Washing with harsh sulfate shampoos every day']},
  curly:{now:'Curly hair (3A-3C) looks best when your curl pattern is defined and hydrated, not brushed out.', tips:['Apply leave-in and curl cream or gel to soaking-wet hair, then scrunch.','Wash 1-2 times a week with a gentle shampoo; condition every wash.','Diffuse on low heat or air dry; don\'t touch your curls while they set.','Refresh on day 2-3 with a water and leave-in spray.','Get a cut from someone who knows curly hair (dry cut or curl-by-curl).'], avoid:['Brushing dry curls','Rough towels (use a T-shirt or microfiber)','Heavy silicones that build up']},
  wavy:{now:'Wavy hair (2A-2C) is easy to weigh down: light products bring the wave out.', tips:['Use light mousse or sea-salt spray on damp hair and scrunch.','Wash 2-3 times a week; use a lightweight conditioner on the ends only.','Air dry or diffuse; plop with a T-shirt for more wave.','Textured crops, flows and curtains work well with waves.'], avoid:['Heavy creams and oils at the roots','Over-brushing']},
  straight:{now:'Straight hair shows oil and flatness fastest: the cut and a little texture product do most of the work.', tips:['Wash every 1-2 days if your scalp gets oily; condition the ends.','Blow-dry with a round brush or your fingers for volume at the root.','Use matte clay or paste for texture, a pea-sized amount, warmed between your palms.','Get a trim every 4-6 weeks for short styles.'], avoid:['Heavy shiny gels (they show scalp and flatness)','Too much product at once']},
  none:{now:'Short or no hair puts the focus on your head shape, beard and skin, so keep them sharp.', tips:['Keep the buzz or shave consistent (same guard every 1-2 weeks).','Moisturize your scalp and use SPF on it.','A shaped beard or stubble line adds structure.','Bold brows and good skin carry the look.'], avoid:['Letting the scalp burn','Uneven, patchy growth between cuts']},
  unknown:{now:'Start by finding your hair type: wash, let it air dry with no product and see whether it dries straight, wavy, curly or coily.', tips:['Wash with a gentle shampoo and always condition.','Find one barber or stylist you trust and stick with them.','Sleep on satin to reduce frizz and breakage.'], avoid:['Lots of heat styling','Changing products every week']}
};
const CONCERN = {
  'Thinning or hairline':'For thinning or a receding hairline, see a dermatologist early: proven treatments work best when started early. A shorter cut or a fade usually makes thinning less noticeable.',
  'Dryness or breakage':'For breakage: deep condition every week, trim split ends, sleep on satin and cut back on heat and tight styles.',
  'Hard to retain length':'To keep your length: moisturize and seal your ends, use protective styles, handle your hair less, and trim only the damaged ends.',
  'Frizz':'For frizz: apply product to wet hair, don\'t touch it while it dries, use a microfiber towel and keep humidity-proof gel or cream on hand.',
  'Shrinkage':'Shrinkage is normal and means your hair is healthy. Stretch it with twist-outs, braid-outs, banding or African threading, all without heat.',
  'Dandruff or itchy scalp':'For dandruff: use an anti-dandruff shampoo (zinc pyrithione or ketoconazole) twice a week, leaving it on for 3-5 minutes. If it doesn\'t clear, see a dermatologist.',
  'Edges':'Edges: skip tight ponytails, braids and heavy edge-control every day. Keep them moisturized and brush gently with a soft brush. Lay them less often and give them breaks.',
  'Thinning loc roots':'Thinning loc roots: retwist less often (every 4-8 weeks), not too tight, and don\'t carry heavy locs or tight updos every day. See a dermatologist if roots keep thinning.',
  'Waves won\'t connect':'Waves not connecting: brush in a consistent direction 15-20 minutes a day (more in the crown), durag every night, and wolf 3-6 weeks before your next cut. Don\'t cut too low.',
  'Razor bumps':'Razor bumps: shave with the grain using a single-blade razor or trimmers with a guard, use a gentle exfoliant (salicylic or glycolic) a few times a week, and don\'t pick ingrown hairs.',
  'Patchy beard':'Patchy beard: let it grow for 6-8 weeks before judging, then shape it short. Even stubble and a sharp neckline look better than long, patchy length. A dermatologist can talk through options.'
};
const STYLE = {
  'Low fade':['Fade starts low, just above the ear, blended up into the sides','Ask for a "low fade, skin or 0 at the bottom, blended into a #2-3, scissors or #4+ on top".','medium, every 2-3 weeks'],
  'Mid fade':['Fade starts at the temple line','Ask for a "mid fade from skin or 0 at the temple, longer on top, crisp line-up".','medium, every 2-3 weeks'],
  'High fade':['Fade high up the head for a sharp, bold look','Ask for a "high skin fade, short, textured top".','high, every 1-2 weeks'],
  'Taper':['Neat at the neck and sideburns only, softest and most professional','Ask for a "low taper at the sideburns and neckline, keep the length on the sides".','low, every 3-4 weeks'],
  'Burst fade':['Fade curves around the ear, great with curls, mohawks and twists','Ask for a "burst fade around the ear, keep the back long".','medium, every 2-3 weeks'],
  'Temple fade':['Fades only at the temples and the back of the neck','Ask for a "temple fade (Brooklyn fade) with a line-up".','medium, every 2 weeks'],
  'Caesar cut':['Short, even all over with a straight fringe, a classic for waves','Ask for a "Caesar, even #1-2 all over, a natural or straight line-up".','low, every 2-3 weeks'],
  'Buzz cut':['One length all over, sharp and easy','Ask for a "buzz with a #1-3 guard all over", or a fade on the sides.','low, every 1-2 weeks'],
  'Line-up / edge-up':['Sharp hairline and temples frame the face','Ask for a "natural line-up" so your hairline isn\'t pushed back.','high, weekly'],
  'Textured crop':['Short, choppy top with a fringe, hides a high hairline','Ask for a "textured crop, point-cut top, fade or taper on the sides".','medium, every 3-4 weeks'],
  'French crop':['Short fringe, clean sides','Ask for a "French crop, short blunt fringe, skin or low fade".','medium, every 3-4 weeks'],
  'Curly top':['Short sides with defined curls on top','Ask for a "fade or taper on the sides, leave 2-4 inches of curls on top, shaped dry".','medium, every 3-4 weeks'],
  'Middle part':['Curtains that fall either side, softens the face','Grow the top to about cheekbone length; ask for "layers with a middle part, tapered sides".','medium, every 6-8 weeks'],
  'Flow':['Longer hair swept back off the face','Grow it out and ask for "a trim to clean the ends and remove weight, no thinning shears".','low, every 8-10 weeks'],
  '180 waves':['Waves from the front to the crown','Ask for a "Caesar with a #1-1.5 guard, with the grain"; brush forward and down.','high, daily brushing'],
  '360 waves':['Waves all the way around the head','Ask for a "#1-1.5 Caesar with the grain"; brush outward from the crown in every direction, durag nightly, then wolf.','high, daily brushing'],
  '540 / 720 waves':['Deeper, layered waves that need very consistent brushing','Ask for a "#1 with the grain"; brush 20-30 minutes a day and wolf for 4-6 weeks at a time.','very high'],
  'Waves with a taper':['Waves on top with a clean taper','Ask for a "#1.5 Caesar with a low taper and line-up".','high'],
  'Starter locs':['The baby stage of locs; your hair locks over months','Start with two-strand twists or comb coils on clean, product-free hair. Ask a loctician for "starter locs, about 1-inch parts".','medium, retwist every 4-6 weeks'],
  'Dreads / locs':['Mature locs that can be styled in lots of ways','Keep them clean: wash weekly, dry them fully, retwist the roots every 4-8 weeks and not too tight.','medium'],
  'Freeform locs':['Locs that form on their own with minimal shaping','Wash regularly and separate the roots so they don\'t merge. No retwisting.','low'],
  'Retwist styles':['Fresh roots with styled locs (barrel twists, two-strand)','Ask for a "retwist and style". Space retwists 4-8 weeks apart.','medium'],
  'Loc updo / barrel twists':['Locs styled up off the face','Ask for "barrel twists" or an updo; skip heavy, tight styles on thinning roots.','medium'],
  'Faux locs':['Loc look with added hair, no commitment','Ask for "faux locs (crochet or wrapped)". Keep your scalp clean and take them out within 8 weeks.','low while in, 4-8 weeks'],
  'Butterfly locs':['Soft, distressed faux locs','Ask for "butterfly locs". Take them out within 6-8 weeks.','low while in'],
  'Afro':['A full, round natural','Ask for an "afro shape-up". Pick it out from the roots and moisturize every day.','medium'],
  'Shaped afro':['A rounded afro with tapered sides','Ask for a "shaped afro with a taper or burst fade", shaped with a pick and clippers.','medium, every 3-4 weeks'],
  'Curly fro (sponge)':['Sponge twists for a short, curly look','Use a twist sponge on moisturized short hair in circles; ask for a "taper with 1-2 inches on top".','medium'],
  'Frohawk':['Natural hair up the middle with short sides','Ask for a "frohawk with a burst fade".','medium'],
  'Puff':['Natural hair gathered into a puff','Use a soft scrunchie, not tight elastics, and move where it sits to protect your edges.','low'],
  'Twist out':['Defined, stretched curls from twists','Two-strand twist damp hair with cream, let it dry fully, then unravel with oiled fingers.','medium, redo every 4-7 days'],
  'Bantu knots':['Coiled knots, or curls when you take them out','Section, twist each one into a knot on moisturized hair, and keep them loose at the root.','medium'],
  'Wash-and-go curls':['Defined curls with no twisting','Put gel on soaking-wet hair in sections, rake it through, then air dry or diffuse.','medium'],
  'Comb coils':['Small defined coils, also a starter-loc method','Coil each section with a rattail comb on clean hair with a little gel.','medium'],
  'Cornrows':['Braids close to the scalp, sharp and low maintenance','Ask for "cornrows, not tight at the edges". Keep them in 1-3 weeks and moisturize your scalp.','low while in'],
  'Box braids':['Separate braids, often with added hair','Ask for "box braids, medium parts, not tight". Take them out within 6-8 weeks.','low while in'],
  'Knotless braids':['Gentler braids that start with your own hair','Ask for "knotless braids". They put less tension on your edges than regular box braids.','low while in'],
  'Fulani braids':['Cornrows mixed with box braids, often with beads','Ask for "Fulani braids" and keep the edges loose.','low while in'],
  'Two-strand twists':['Two sections twisted together, a protective style','Twist moisturized, stretched hair. Keep them 1-3 weeks.','low'],
  'Sponge twists':['Short twists made with a twist sponge','Moisturize, then rub the sponge in circles. Works best with 1-3 inches of hair.','low'],
  'Comb twists':['Neat short twists made with a comb','Coil small sections with a comb and gel, a good starter-loc option too.','medium'],
  'Taper with twists':['Twists on top, tapered sides','Ask for a "taper or burst fade, keep the top for twists".','medium'],
  'Silk press':['Natural hair straightened smooth and shiny','Go to a stylist experienced with your texture. Heat protectant always, and no more than every 6-8 weeks.','medium'],
  'Long layers':['Movement and shape for long hair','Ask for "long face-framing layers, remove weight, keep the length".','low, every 8-12 weeks'],
  'Bob':['Chin- to shoulder-length cut','Ask for a bob at the length that hits your best feature (jaw or cheekbones).','medium, every 6-8 weeks'],
  'Curtain bangs':['Soft bangs parted in the middle','Ask for "curtain bangs that hit at the cheekbones".','medium, trim every 4-6 weeks'],
  'Sleek ponytail':['Smooth, pulled-back pony','Use a soft hair tie and light gel; switch styles often to protect your edges.','low'],
  'Wig / install':['Protective style with endless looks','Braid down flat, protect your edges, keep your scalp clean and take breaks between installs.','medium']
};
const GROUP_FIT = s => /wave/i.test(s) ? ['wavy','curly','coily'] : /loc|dread|twist|afro|fro|puff|bantu|coil|cornrow|braid|fulani/i.test(s) ? ['curly','coily','wavy'] : /silk press/i.test(s) ? ['curly','coily','wavy'] : ['straight','wavy','curly','coily','none','unknown'];

function hairstyles(a){
  const tk = texKey(a.hairTex), chosen = a.hairStyles||[];
  let list = chosen.filter(s => STYLE[s] && (GROUP_FIT(s).includes(tk) || tk==='unknown'));
  if(list.length < 3){
    const defaults = {coily:['360 waves','Shaped afro','Two-strand twists','Starter locs','Cornrows'], curly:['Curly top','Burst fade','Twist out','Wash-and-go curls'], wavy:['Textured crop','Middle part','Flow','Low fade'], straight:['Textured crop','French crop','Mid fade','Middle part'], none:['Buzz cut','Line-up / edge-up','Low fade'], unknown:['Low fade','Taper','Textured crop']}[tk];
    for(const s of defaults) if(!list.includes(s)) list.push(s);
  }
  if(/feminine/i.test(a.styleFor||'')) list = [...list.filter(s=>!/fade|buzz|caesar|crop|crew|flat top/i.test(s) || chosen.includes(s)), ...['Long layers','Twist out','Knotless braids','Silk press','Curtain bangs'].filter(s=>GROUP_FIT(s).includes(tk))].filter((v,i,x)=>x.indexOf(v)===i);
  const short = /bald|short/i.test(a.hairLen||'');
  return list.slice(0,5).map(s => { const [why, ask, upkeep] = STYLE[s];
    const grow = short && /locs|afro|braid|twist out|bantu|flow|long|bob|silk|middle part|curtain/i.test(s) && !/starter|sponge|comb/i.test(s) ? ' You\'ll need some more length first: grow it out and get it shaped along the way.' : '';
    const fit = tk!=='unknown' && GROUP_FIT(s).includes(tk) ? ` Works well with ${a.hairTex.split(' (')[0].toLowerCase()} hair.` : '';
    return {name:s, why: why + '.' + fit + grow, ask, upkeep}; });
}

/* ---------- other areas ---------- */
function area(name, a){
  const tk = texKey(a.hairTex), con = a.hairCon||[], eye = a.eyeGoals||[], skc = a.skinCon||[], minor = !S.me?.adult;
  switch(name){
    case 'Hair': { const h = HAIR_CARE[tk]; return {area:'Hair', now:h.now, tips:[...con.filter(c=>CONCERN[c]).map(c=>CONCERN[c]), ...h.tips].slice(0,6), avoid:h.avoid}; }
    case 'Jawline': return {area:'Jawline', now:'A sharp jawline mostly comes from lower body fat, good posture and grooming. The bone itself can\'t be trained.', tips:['Get leaner slowly through training and food habits (see the Lean-out circuit).','Keep your chin slightly in and your neck long, not pushed forward.','Rest your tongue on the roof of your mouth with your lips closed. It\'s good posture, but it won\'t reshape bone.','Shape your facial hair along the jaw and keep the neckline clean.','In photos, push your face slightly forward and down toward the camera.'], avoid:['Bone smashing or hard mewing','Jaw-trainer gadgets (they can strain the jaw joint)','Crash diets']};
    case 'Eye area': return {area:'Eye area', now:'The eye shape itself is bone and soft tissue, but puffiness, dark circles, brows and your expression change how sharp your eyes look.', tips:[
        has(eye,'puff')?'For puffiness: 7-9 hours of sleep, less salt and alcohol late at night, sleep slightly elevated, cold compress in the morning.':'Sleep 7-9 hours; it\'s the biggest fix for tired eyes.',
        has(eye,'dark circle')?'For dark circles: SPF around the eyes, a caffeine or vitamin C eye product and more sleep. Some dark circles are genetic and only concealer covers them.':'',
        has(eye,'hunter')?'"Hunter eyes" are mostly bone structure and fat. What helps the look: lower body fat, less puffiness, straighter groomed brows, and a relaxed lower lid instead of wide-open eyes.':'A relaxed lower lid and a slight squint read more confident in photos.',
        has(eye,'brow')?'Brows: tidy the strays under the brow, keep the natural shape and brush them up with clear gel.':'',
        has(eye,'lash')?'Lashes: be gentle when removing makeup and don\'t pull or rub; a dermatologist can advise on growth options.':'',
        has(eye,'glasses')?'Glasses: pick frames about as wide as your face, with the top line following your brows; contrast your face shape (round face, angular frames).':''].filter(Boolean), avoid:['Rubbing your eyes','Eyelid tape or other "fox eye" tricks','Unregulated eye products']};
    case 'Skin': { const t = a.skinType||'Not sure'; return {area:'Skin', now:`For ${t.toLowerCase()} skin: keep it simple and consistent. Cleanser, moisturizer and SPF every single day do more than any trendy product.`, tips:[
        'SPF 30+ every morning, every skin tone, even when it\'s cloudy.',
        /oily/i.test(t)?'Use a gel cleanser and a light, oil-free moisturizer.':/dry/i.test(t)?'Use a cream cleanser and a rich moisturizer with ceramides.':/sensitive/i.test(t)?'Use fragrance-free products and patch-test anything new on your jaw for 3 days.':'Use a gentle cleanser and a light moisturizer.',
        has(skc,'acne')?(minor?'For acne: gentle cleanser, a non-comedogenic moisturizer, and benzoyl peroxide or salicylic acid spot use. If it\'s painful or leaves marks, see a doctor or dermatologist.':'For acne: benzoyl peroxide or salicylic acid, introduced slowly; see a dermatologist if it sticks around or scars.'):'',
        has(skc,'dark spot','hyperpig')?'For dark spots: daily SPF is the most important step, plus niacinamide or azelaic acid. Don\'t pick; picking leaves more marks, especially on deeper skin tones.':'',
        has(skc,'razor','ingrown')?CONCERN['Razor bumps']:'',
        has(skc,'texture')?'For texture: a gentle exfoliant (lactic or salicylic acid) 2-3 nights a week, never on broken skin.':'',
        has(skc,'redness')?'For redness: fragrance-free products, skip scrubs and hot water, and see a dermatologist if it flushes often.':'',
        'Drink water, sleep and change your pillowcase twice a week.'].filter(Boolean).slice(0,6), avoid:['Scrubs and harsh physical exfoliants','Skin-bleaching or "whitening" creams','Using lots of active products at once']}; }
    case 'Body': { const g = a.body||'Stay healthy'; return {area:'Body', now:/lean/i.test(g)?'Losing fat slowly (about 0.5% of bodyweight a week) is what shows your face structure and abs.':/muscle/i.test(g)?'Muscle builds slowly through progressive training, enough protein and sleep.':/recomp/i.test(g)?'Recomp: train with weights, eat around maintenance with plenty of protein, and be patient.':'Train 3 times a week, walk daily and sleep well.', tips:['Strength train 2-4 times a week with good form.','Walk 7-10k steps a day.','Build meals around protein, vegetables and whole foods.','Sleep 7-9 hours; it controls appetite and recovery.', minor?'You\'re still growing, so focus on technique and bodyweight or light weights, not maxing out.':'Increase weight or reps a little every week.'], avoid:['Crash diets and skipping meals','Steroids, SARMs, fat burners or "peptides"','Training through sharp pain']}; }
    case 'Style': return {area:'Style', now:'Fit beats brand: clothes that fit your shoulders and length make anyone look better.', tips:['Shoulder seams should sit on your shoulder bone; sleeves should end at the wrist.','Build a base of plain tees, a good pair of jeans, clean white sneakers and one jacket.','Pick colours near your face that make your skin look healthy. Try earth tones, navy, olive, black and white.',`Match your vibe: ${(a.vibe||['clean & polished']).join(', ').toLowerCase()}.`,'Keep shoes clean; people notice them.'], avoid:['Oversized everything with no shape','Visible logos everywhere']};
    case 'Smile': return {area:'Smile', now:'A confident smile is one of the biggest attractiveness boosts and it\'s fully in your control.', tips:['Brush twice a day, floss daily and see a dentist every 6 months.','Practice a relaxed smile in the mirror; slight squint, show some top teeth.','Cut down on coffee, tea and soda between meals to prevent stains.','Ask a dentist before any whitening.'], avoid:['DIY whitening hacks (lemon, baking soda scrubs)','Online DIY aligners without a dentist']};
    case 'Posture': return {area:'Posture', now:'Good posture instantly adds height, frames the jaw and looks more confident.', tips:['Stack ear over shoulder over hip; chin slightly tucked.','Do chin tucks and wall angels daily (see the Face & posture routine).','Strengthen your upper back: rows and face pulls.','Raise your phone and screen to eye level.'], avoid:['Long hours hunched over your phone','Forcing an exaggerated "chest out" pose']};
    case 'Facial hair': return {area:'Facial hair', now:'A clean, intentional shape matters more than how full it is.', tips:['Pick one length and keep it consistent with a trimmer guard.','Neckline: one to two fingers above the Adam\'s apple. Cheek line: natural or slightly lower.','Use beard oil or balm for softness, and wash it with gentle cleanser.', CONCERN['Razor bumps'], has(a.hairCon,'patchy')?CONCERN['Patchy beard']:'Stubble (3-5mm) defines the jaw on almost everyone.'].filter(Boolean), avoid:['Minoxidil or "beard growth" pills without a doctor','Dull blades']};
    case 'Confidence': return {area:'Confidence', now:'Confidence comes from small wins you keep, not from waiting to feel ready.', tips:['Keep one daily promise to yourself (your habits tracker).','Eye contact and a slower way of speaking read as confident.','Train; strength progress builds real self-belief.','Compare yourself to last month\'s you, not to strangers online.'], avoid:['Rating yourself all day','Doom-scrolling looksmax forums']};
  }
  return null;
}

function routine(a){
  const t = a.skinType||'', tk = texKey(a.hairTex), time = a.time||'20 min', skc = a.skinCon||[];
  const am = ['Rinse or gentle cleanse', /dry/i.test(t)?'Rich moisturizer':'Light moisturizer', 'SPF 30+ (face, ears and neck)'];
  if(has(skc,'dark spot','hyperpig')) am.splice(2,0,'Niacinamide or vitamin C serum');
  if(tk==='coily'||tk==='curly') am.push('Refresh hair with water and leave-in, then seal the ends');
  if(has(a.hairStyles,'wave')) am.push('Brush your waves for 10-15 minutes');
  if(!/10 min/.test(time)) am.push('5 minutes of posture work (chin tucks, wall angels)');
  const pm = ['Cleanse (double cleanse if you wore SPF all day)', has(skc,'acne')?'Treat spots with benzoyl peroxide or salicylic acid':has(skc,'texture')?'Gentle exfoliant 2-3 nights a week':'Moisturizer', 'Lip balm'];
  if(tk==='coily'||tk==='curly'||has(a.hairStyles,'wave','loc','braid','twist')) pm.push(has(a.hairStyles,'wave')?'Durag on for the night':'Satin bonnet or pillowcase');
  pm.push('Screens off 30 minutes before bed, 7-9 hours of sleep');
  const weekly = [tk==='coily'?'Wash day: shampoo, deep condition, LOC moisture':tk==='curly'?'1-2 wash days with deep conditioner':'Wash hair as needed and deep condition once', 'Change your pillowcase twice', 'Trim nails and tidy your brows', 'Take your weekly check-in photos', /1 hour|40/.test(time)?'3-4 workouts':'2-3 workouts'];
  if(has(a.hairStyles,'loc')) weekly.push('Wash locs and dry them fully (no mildew)');
  return {am, pm, weekly};
}
function products(a){
  const t = a.skinType||'', tk = texKey(a.hairTex), b = a.budget||'Low', skc = a.skinCon||[];
  const out = [{type:'SPF 30+ sunscreen', why:'Prevents dark spots, aging and uneven tone on every skin tone.'},
    {type: /oily/i.test(t)?'Gel cleanser':'Gentle cream or gel cleanser', why:'Cleans without stripping.'},
    {type: /dry/i.test(t)?'Ceramide moisturizer':'Light oil-free moisturizer', why:'Keeps your skin barrier healthy.'}];
  if(has(skc,'acne')) out.push({type:'Benzoyl peroxide or salicylic acid treatment', why:'Proven, over-the-counter acne care.'});
  if(has(skc,'dark spot','hyperpig')) out.push({type:'Niacinamide or azelaic acid serum', why:'Gently fades dark marks.'});
  if(tk==='coily'||tk==='curly') out.push({type:'Moisturizing leave-in conditioner + sealing oil', why:'The core of textured-hair moisture.'}, {type:'Satin bonnet, durag or pillowcase', why:'Stops breakage and frizz overnight.'});
  else if(tk==='straight'||tk==='wavy') out.push({type:'Matte clay or sea-salt spray', why:'Adds texture and hold without shine.'});
  if(has(a.hairStyles,'wave')) out.push({type:'Medium or hard wave brush + durag', why:'Brushing and compression make waves.'});
  if(has(a.focus,'Facial hair')) out.push({type:'Beard trimmer with guards', why:'Keeps your length consistent.'});
  return out.slice(0, b==='Low'?4:6);
}

M.localBlueprint = a => {
  const focus = (a.focus&&a.focus.length ? a.focus : ['Hair','Skin','Jawline']).slice(0,8);
  const areas = focus.map(f => area(f, a)).filter(Boolean);
  const progs = []; const add = id => { if(M.PROGRAMS?.some(p=>p.id===id) && !progs.includes(id)) progs.push(id); };
  if(has(focus,'Jawline')) add('jaw'); if(has(focus,'Eye')) add('eyes'); if(has(focus,'Hair')) add('hair'); if(has(focus,'Posture')) add('face');
  if(has(focus,'Body')) add(/lean/i.test(a.body||'')?'lean':/muscle|recomp/i.test(a.body||'')?'full':'z2');
  if(progs.length<2) add('face');
  const vibe = (a.vibe||[]).length ? (a.vibe||[]).join(', ').toLowerCase() : 'your best, most put-together self';
  return {headline: `The ${((a.vibe||[])[0]||'glow-up').replace(/ \/.*$/,'')} blueprint`, vibe:`You're building ${vibe}${a.vibeText?`: ${a.vibeText}`:''}. Here's the plan to get there.`,
    areas, hairstyles: has(focus,'Hair') || (a.hairStyles||[]).length ? hairstyles(a) : [], routine: routine(a), products: products(a),
    honest:'Bone structure, eye shape and height don\'t change with habits. Body fat, skin, hair, grooming, posture, style and confidence do, and together they change how you look a lot more than most people expect.',
    programs: progs.slice(0,4)};
};

/* ---------- ask the coach ---------- */
const KB = [
  [/360|180|540|720|\bwave/i, a=>['Brush with a medium or hard brush in the direction your waves should go (outward from the crown for 360s), 15-20 minutes a day, more on the crown and back.','Put on a durag every night, and for about 30 minutes after brushing and moisturizing to compress the waves.','Moisturize lightly with a wave pomade or butter; don\'t overload your hair.','"Wolf" (skip cuts) for 3-6 weeks to build depth, then get a #1-1.5 Caesar cut with the grain.','If the back won\'t connect, spend extra time there and stay consistent. It takes weeks.']],
  [/loc|dread|retwist/i, a=>['Start locs on clean, product-free hair with comb coils, two-strand twists, braids or interlocking.','Retwist every 4-8 weeks. Retwisting too often or too tight thins your roots.','Wash weekly with a residue-free shampoo and dry your locs completely (wet locs can grow mildew).','Moisturize with a light spray (water + a little oil). Skip heavy butters and beeswax; they build up.','Sleep in a satin bonnet or wrap. If your roots keep thinning or you see bald patches, see a dermatologist.']],
  [/afro|\bfro\b|twist.?out|bantu|4c|coily|kinky|natural hair/i, a=>['Moisture is everything: use a water-based leave-in, then oil, then cream (LOC), on damp hair.','Detangle gently when wet and conditioned, ends first, with your fingers or a wide-tooth comb.','Twist-outs, braid-outs and banding stretch your hair without heat.','Sleep on satin, wash every 7-10 days, deep condition weekly.','Use a pick from the roots for afro volume; trim the ends every 8-12 weeks.']],
  [/braid|cornrow|knotless|box braid|protective/i, a=>['Ask for braids that aren\'t tight. If you feel pain or see bumps, they\'re too tight and they\'ll damage your edges.','Keep braids in for 6-8 weeks at most, cornrows 1-3 weeks.','Moisturize your scalp and the length of your braids with a light spray; clean your scalp with a diluted cleanser.','Take them out gently and deep condition before the next style.','Knotless braids put less weight on your edges than traditional box braids.']],
  [/curl|curly|frizz|define/i, a=>['Style on soaking-wet hair: leave-in, curl cream, then gel, and scrunch.','Don\'t touch your hair while it dries; diffuse on low heat or air dry.','Scrunch out the gel cast once it\'s fully dry for soft, defined curls.','Use a microfiber towel or T-shirt and sleep on satin.','Get your cut from someone who cuts curls dry or curl-by-curl.']],
  [/fade|haircut|barber|what cut|hairstyle|style my hair/i, a=>[`For your hair (${a.hairTex||'any texture'}), styles to try: ${hairstyles(a).slice(0,3).map(h=>h.name).join(', ')}.`,'Bring 2-3 photos of the cut you want, ideally on someone with your hair texture.','Use the exact words: fade height (low, mid or high), guard numbers, top length and line-up style.','Ask for a "natural" line-up so your hairline doesn\'t get pushed back.','Fades need a touch-up every 2-3 weeks; tapers last 3-4 weeks.']],
  [/hairline|thinning|balding|hair loss|receding/i, a=>['See a dermatologist early. Proven treatments work best when you start sooner, and they can confirm what\'s causing it.','Shorter cuts, textured crops and fades make thinning much less noticeable.','Be gentle: no tight styles, harsh bleaching or heavy heat.','A healthy diet, sleep and managing stress all support your hair.','Skip unregulated pills and oils that promise regrowth.']],
  [/beard|stubble|facial hair|mustache|patchy/i, a=>['Let it grow for 6-8 weeks before judging how full it is.','Keep one length with a trimmer guard; stubble (3-5mm) suits almost everyone.','Neckline: one to two fingers above the Adam\'s apple. Keep the cheek line natural.','Use beard oil for softness and the skin underneath.','For patches, a shorter even length looks better than long and uneven. A dermatologist can talk through options.']],
  [/razor bump|ingrown|bumps after shav/i, ()=>['Shave with the grain using a single-blade razor, or use trimmers with a guard.','Prep with warm water and a gentle shave cream; don\'t stretch the skin.','Use a gentle exfoliant (salicylic or glycolic) a few times a week.','Don\'t pick or tweeze ingrown hairs.','If you get lots of painful bumps, a dermatologist can help.']],
  [/acne|pimple|breakout|zit/i, a=>['Gentle cleanser twice a day, a non-comedogenic moisturizer and SPF.','Use benzoyl peroxide or salicylic acid. Start every other day.','Don\'t pick; it causes dark marks and scars.','Change your pillowcase often and clean your phone screen.',S.me?.adult?'If it\'s painful, cystic or not better after 8-12 weeks, see a dermatologist; there are very effective prescription options.':'If it\'s painful or not improving after a couple of months, ask a parent to take you to a doctor or dermatologist.']],
  [/dark spot|hyperpig|marks|uneven tone|discolou?r/i, ()=>['Daily SPF 30+ is the most important step; without it, spots come back.','Niacinamide or azelaic acid fade marks gently over 8-12 weeks.','Don\'t pick spots or scrub; irritation makes marks darker, especially on deeper skin tones.','Avoid skin-bleaching creams.','See a dermatologist for stubborn marks.']],
  [/skin|skincare|routine|glow|texture|oily|dry skin/i, a=>[`For ${(a.skinType||'your').toLowerCase()} skin: cleanser, moisturizer and SPF every day is the base.`,'Add one active at a time (niacinamide is a gentle first one) and give it 6-8 weeks.','Sleep, water and protein-rich food show up in your skin.','Patch-test new products on your jaw for 3 days.','See a dermatologist for anything painful or persistent.']],
  [/hunter eye|canthal|eye tilt|eyes look|tired eyes|puff|dark circle/i, ()=>['Eye shape and "hunter eyes" are mostly bone and fat, so they can\'t be trained.','What changes the look: lower body fat, less puffiness (sleep, less salt and alcohol at night), groomed straighter brows.','A relaxed lower lid and slight squint reads sharper than wide-open eyes in photos.','For dark circles: sleep, SPF, a caffeine eye product, and concealer if it\'s genetic.','Skip eyelid tape and "fox eye" tricks.']],
  [/brow/i, ()=>['Clean up the strays under the brow; keep the natural top line.','Brush up with clear brow gel each morning.','Don\'t over-pluck. Fuller, straighter brows look stronger.','A brow tint or a professional shaping once can set a great base shape.']],
  [/jaw|mew|chin|bone smash|face fat|double chin/i, a=>['Lower body fat is what sharpens a jawline most: training plus steady food habits.','Good posture (neck long, chin slightly tucked) shows the jaw better.','Resting your tongue on the roof of your mouth is fine posture, but it won\'t reshape adult bone. Skip "hard mewing".','Never try bone smashing, and skip jaw-trainer gadgets (jaw joint strain).','Facial hair shaped along the jaw adds definition; in photos, push your face slightly forward.']],
  [/posture|slouch|neck/i, ()=>['Stack your ears over your shoulders over your hips.','Daily chin tucks (10×) and wall angels (10×).','Strengthen your upper back with rows and face pulls 2-3 times a week.','Put screens at eye level.','Try the Face & posture routine in Programs.']],
  [/lose fat|lean|weight|abs|cut\b|body fat/i, a=>['Lose slowly: about 0.5% of your bodyweight a week.','Build meals around protein and vegetables; cut liquid calories.','Lift 3 times a week to keep muscle, and walk 8-10k steps a day.','Sleep 7-9 hours; poor sleep makes you hungrier.',S.me?.adult?'Skip fat burners, DNP and crash diets: they\'re dangerous.':'You\'re still growing, so focus on habits and training, not dieting hard. Talk to a doctor before cutting calories.']],
  [/muscle|bulk|gym|shoulder|bigger|workout|train/i, a=>['Follow a simple program 3-4 days a week: squat, hinge, push, pull, with good form.','Add a little weight or a rep each week (progressive overload).','Eat enough protein and a small calorie surplus to build.','Sleep is when you grow; get 7-9 hours.',S.me?.adult?'Avoid steroids and SARMs; the risks are serious.':'Stick to bodyweight and light-to-moderate weights with perfect form; avoid maxing out.']],
  [/height|taller|short/i, ()=>['Adult height is set by your bones. Nothing safe changes it.','Posture can add 1-3 cm of visible height right away.','Monochrome outfits, fitted clothes and good shoes make you look taller.','Shorter hair on the sides with volume on top adds visual height.']],
  [/cloth|outfit|style|fashion|dress|fit\b/i, a=>['Fit first: shoulder seams on your shoulder bone, sleeves ending at the wrist, pants with little to no break.','Start with a capsule: plain tees, one great jacket, dark jeans, clean white sneakers.','Pick colours that suit your skin tone near your face.',`Lean into your vibe: ${(a.vibe||['clean & polished']).join(', ').toLowerCase()}.`,'Keep shoes, nails and hair fresh; those details carry the outfit.']],
  [/teeth|smile|whiten/i, ()=>['Brush twice a day for 2 minutes, floss daily, dentist every 6 months.','Cut down on coffee, tea and soda between meals to prevent stains.','Ask a dentist before whitening; skip DIY lemon or baking soda hacks.','Practice a relaxed smile in the mirror. It\'s one of the biggest looks boosts.']],
  [/confiden|shy|anxious|self.?esteem|ugly/i, ()=>['Track small wins: keep one daily habit and check it off.','Compare yourself to last month\'s you, not to people online.','Train. Getting stronger builds real confidence.','Eye contact, a slower way of speaking and good posture read as confident even when you don\'t feel it.','If low mood sticks around, talking to someone you trust or a counselor really helps.']],
  [/photo|selfie|picture|angle|lighting/i, ()=>['Face a window for soft, even light; avoid overhead light.','Camera at eye level or slightly above, about an arm and a half away.','Push your face slightly forward and down to define the jaw.','Relaxed eyes with a slight squint, and a slight smile.','No beauty filters; they make check-in comparisons useless.']],
  [/sleep|tired/i, ()=>['Aim for 7-9 hours with the same bed and wake time every day.','Morning daylight and no screens 30-60 minutes before bed.','Keep your room cool, dark and quiet.','Sleep on your back on a satin pillowcase for less puffiness and fewer creases.']]
];
M.localAsk = (q, a={}) => {
  const hit = KB.find(([re]) => re.test(q));
  if(hit) return hit[1](a).filter(Boolean).map(s => '• ' + s).join('\n');
  return ['I don\'t have a specific answer for that one yet. Here\'s what I can help with:','• Hair: waves, locs, afros, braids, curls, fades and cuts, hairline','• Skin: acne, dark spots, razor bumps, routines','• Face: jawline, eye area and brows, smile','• Body: fat loss, muscle, posture','• Style and photos','Try asking something like "how do I get my waves to connect?"'].join('\n');
};

/* ---------- training week ---------- */
M.localTraining = (days, eq, ex) => {
  const n = +days || 3, gym = /gym/i.test(eq), db = /dumbbell|band/i.test(eq), adult = !!S.me?.adult, newb = /new/i.test(ex);
  const sets = newb ? '2-3' : '3-4';
  const lower = gym ? [`Squat ${sets}×6-10`,`Romanian deadlift ${sets}×8-10`,'Leg press 2×10-12','Calf raise 3×12'] : db ? [`Goblet squat ${sets}×10-12`,`Dumbbell RDL ${sets}×10`,'Split squat 2×10 each','Calf raise 3×15'] : [`Squat ${sets}×15`,'Reverse lunge 3×10 each','Glute bridge 3×15','Wall sit 2×40s'];
  const push = gym ? [`Bench press ${sets}×6-10`,`Overhead press ${sets}×8`,'Incline dumbbell press 2×10','Lateral raise 3×12-15'] : db ? [`Dumbbell floor press ${sets}×10`,`Dumbbell shoulder press ${sets}×10`,'Lateral raise 3×15','Push-up 2×max'] : [`Push-up ${sets}×max-2`,'Pike push-up 3×8','Dips on a chair 3×10','Plank 3×40s'];
  const pull = gym ? [`Lat pulldown or pull-up ${sets}×8-10`,`Seated row ${sets}×10`,'Face pull 3×15','Curl 2×12'] : db ? [`One-arm row ${sets}×10 each`,'Band pull-apart 3×20','Reverse fly 3×15','Curl 2×12'] : ['Towel or table row 3×10','Superman hold 3×30s','Wall angels 3×10','Doorframe row 3×12'];
  const fullB = [lower[0], push[0], pull[0], lower[1], 'Plank 3×40s'];
  const plans = {
    2:[['Mon','Full body A','full',fullB],['Thu','Full body B','full',[lower[1],push[1],pull[1],lower[2],'Side plank 2×30s each']]],
    3:[['Mon','Full body A','full',fullB],['Wed','Lean-out + posture','lean',['Lean-out circuit (20 min)','Chin tucks 2×10','Wall angels 2×10']],['Fri','Full body B','full',[lower[1],push[1],pull[1],lower[2],'Lateral raise 3×15']]],
    4:[['Mon','Upper (push focus)','vtaper',push],['Tue','Lower','full',lower],['Thu','Upper (pull focus)','vtaper',pull],['Sat','Zone 2 + mobility','z2',['Zone 2 cardio 30-40 min','Mobility & stretch 10 min']]],
    5:[['Mon','Push','vtaper',push],['Tue','Pull','vtaper',pull],['Wed','Lower','full',lower],['Fri','Upper mix','vtaper',[push[0],pull[0],push[3]||'Lateral raise 3×15',pull[2]]],['Sat','Zone 2 + mobility','z2',['Zone 2 cardio 30-45 min','Mobility & stretch 10 min']]]
  };
  const list = (plans[n]||plans[3]).map(([day,focus,program,items]) => ({day, focus, program: M.PROGRAMS?.some(p=>p.id===program)?program:'', items}));
  list.push({day:'Daily', focus:'Steps + posture', program:'face', items:['7-10k steps','Face & posture routine (10 min)','Sleep 7-9 hours']});
  return {days:list, notes: `${adult?'Add a little weight or a rep each week while your form stays clean.':'You\'re still growing: keep the weights light-to-moderate, focus on perfect form and never max out.'} Take a rest day after hard sessions, and stop any exercise that causes sharp pain.`};
};

/* ---------- 30/60/90-day glow-up plan ---------- */
const PLAN_TASKS = {
  jawline:['Do the Jawline routine 4× this week','Walk 8k+ steps daily','Shape your facial-hair line or neckline'], symmetry:['Take check-in photos in the same light and angle','Sleep on your back 4 nights','Practice a relaxed, even expression in the mirror'],
  chin:['Do chin tucks daily','Fix your screen height to eye level','Try a facial-hair shape that balances the chin'], cheekbones:['Cut late-night salty snacks','Drink water through the day','Lean-out circuit 2× this week'],
  proportions:['Get a haircut that adds volume where your face needs it','Try a new part or fringe','Take photos from further away with less zoom'], eyes:['7-9 hours of sleep every night','Cold compress each morning','Tidy your brows'],
  brows:['Clean up stray brow hairs','Brush brows up with clear gel daily','Try a professional brow shaping'], nose:['Shoot photos from further away','Find your best lighting','Try a hairstyle with more volume'],
  lips:['Lip balm with SPF daily','Gentle lip exfoliation weekly','Drink more water'], skin:['SPF every morning','Cleanse and moisturize every night','Add one active ingredient and stick with it'],
  harmony:['Lock in your haircut, brows and facial hair as one look','Pick 3 colours that suit you for clothes','Practice your best photo smile'], photo:['Find a window spot for check-ins','Camera at eye level, arm and a half away','No filters on progress photos']
};
M.localPlan = (analysis, goals=[], days=30) => {
  const weeks = Math.ceil(days/7);
  const focus = analysis?.categories ? Object.entries(analysis.categories).sort((x,y)=>x[1].score-y[1].score).map(([k])=>k).slice(0,4) : [];
  const fromGoals = (goals||[]).map(g => /skin/i.test(g)?'skin':/jaw|face/i.test(g)?'jawline':/hair|groom/i.test(g)?'harmony':/fit|body|muscle|lean/i.test(g)?'cheekbones':/style/i.test(g)?'harmony':/photo/i.test(g)?'photo':null).filter(Boolean);
  const keys = [...new Set([...focus, ...fromGoals, 'skin', 'photo'])];
  const themes = ['Build the base','Lock in the routine','Level up','Push the details','Make it automatic','Refine','Fine-tune','Show it off','Stay consistent','Peak week','Habits on autopilot','Review and reset','Final push'];
  const out = [];
  for(let w=1; w<=weeks; w++){
    const k1 = keys[(w-1)%keys.length], k2 = keys[w%keys.length];
    const tasks = [...(PLAN_TASKS[k1]||[]).slice(0,2), ...(PLAN_TASKS[k2]||[]).slice(0,1), w%2? 'Strength train 3× this week' : 'Zone 2 cardio 2× this week', w%2===0||w===1 ? 'Take your weekly check-in photos' : 'Try one new grooming or style upgrade'];
    out.push({week:w, theme: themes[w-1] || 'Stay consistent', tasks:[...new Set(tasks)].slice(0,5)});
  }
  return {title:`Your ${days}-day glow-up`, weeks:out, daily:['SPF every morning','7-9 hours of sleep','8k+ steps','Protein at every meal','5 minutes of posture work']};
};
}
