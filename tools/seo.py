"""Build the static guide pages search engines can read (the app itself is JavaScript, so Google sees little of it).
Run: python3 tools/seo.py  -> writes <slug>/index.html for each page, plus sitemap.xml and robots.txt."""
import os, html, json, datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://moggedapp.github.io'
TODAY = datetime.date.today().isoformat()

PAGES = [
 dict(slug='face-rating', title='Free AI Face Rating App (Private, On-Device)', h1='Free AI face rating that stays on your device',
  desc='Rate your face for free with on-device AI: a 12-category breakdown, your face shape and a plan for what to improve. Your photo is analyzed on your phone, not uploaded for scoring.',
  cta='Get my free face rating', body='''
<p>Most "rate my face" sites give you one number and nothing to do with it. MOGGED maps 478 points on your face with on-device AI and gives you a <b>12-category breakdown</b>, your <b>face shape</b>, what's already working, and a plan for what you can actually change.</p>
<h2>How it works</h2>
<ol><li>Take a clear, front-facing selfie in good light (the camera guide helps you line up).</li>
<li>The face model runs right in your browser. Your photo isn't uploaded to be scored.</li>
<li>You get an overall score, a radar chart of every category and your strongest features.</li>
<li>Turn it into a personal plan: hairstyles for your hair type, skin routine, grooming and posture.</li></ol>
<h2>What gets scored</h2>
<p>Things like facial harmony and symmetry, proportions (facial thirds and width-to-height), jawline definition, eye area, skin clarity, and presentation factors such as hair framing and grooming. Lighting and camera angle change results a lot, so compare photos taken the same way.</p>
<h2>An honest rating</h2>
<p>Bone structure, like eye shape and jaw width, mostly can't be trained. The things that change how you look are body fat, sleep, skin, hair that suits your face, grooming, posture and expression. MOGGED focuses on those, and never suggests surgery, "bone smashing" or anything unsafe.</p>
<p class="small">Face scoring and 1v1 Mog Battles are for adults (18+). Everyone can use glow-up plans, workouts, progress check-ins and Shorts.</p>'''),
 dict(slug='face-shape', title='What Face Shape Do I Have? Free Face Shape Detector + Hairstyles', h1="What's my face shape?",
  desc='Find your face shape (oval, round, square, heart, diamond, oblong) with a free on-device face scan, plus the haircuts, beard shapes and glasses that suit each one.',
  cta='Find my face shape', body='''
<p>Guessing your face shape in the mirror is hard. MOGGED measures it from your selfie: the width of your forehead, cheekbones and jaw, and the length of your face. Then it tells you which cuts and styles balance it.</p>
<h2>The six main face shapes</h2>
<h3>Oval</h3><p>Length a bit more than width, softly rounded jaw. Most styles work; avoid heavy fringes that hide your balance.</p>
<h3>Round</h3><p>Width and length about equal, soft jaw. Add height and angles: a fade or taper with volume on top, a textured quiff, a short boxed beard. Avoid very round frames.</p>
<h3>Square</h3><p>Strong, wide jaw and straight sides. Most short cuts suit you: crew cut, buzz, side part. Softer textures balance a very sharp jaw.</p>
<h3>Heart</h3><p>Wider forehead, narrow chin. Medium length and side-swept styles; a fuller beard adds width at the jaw.</p>
<h3>Diamond</h3><p>Cheekbones widest, narrow forehead and chin. Fringes and textured tops add width up top; avoid very tight sides with lots of height.</p>
<h3>Oblong</h3><p>Noticeably longer than wide. Avoid tall styles; keep some width on the sides, try a fringe, and keep beards fuller on the sides than the chin.</p>
<h2>Your hair texture matters as much as your shape</h2>
<p>A style only works if it works with your hair. MOGGED's plan covers every texture, straight to 4C, including waves, locs, afros, twists, braids and fades, and says what to ask your barber or stylist for.</p>'''),
 dict(slug='looksmaxxing', title='Looksmaxxing the Safe Way: What Actually Changes Your Look', h1='Looksmaxxing, minus the nonsense',
  desc="A no-nonsense guide to looksmaxxing and softmaxxing: what actually changes how you look (skin, hair, body fat, sleep, posture, style) and what's a myth or unsafe.",
  cta='Get my glow-up plan', body='''
<p>Looksmaxxing just means making the most of how you look. Most of what moves the needle is boring and safe. Most of what goes viral is useless or dangerous.</p>
<h2>What actually works</h2>
<ul><li><b>Body fat.</b> Getting leaner is the biggest "jawline" upgrade most people can make. Train, eat enough protein, be patient.</li>
<li><b>Hair that suits your face and texture.</b> The right cut changes your whole face. Find a barber or stylist who knows your hair type.</li>
<li><b>Skin.</b> Gentle cleanser, moisturizer, daily sunscreen for every skin tone. See a dermatologist for acne that won't quit.</li>
<li><b>Sleep and less puffiness.</b> 7 to 9 hours does more for your eye area than any "hunter eyes" trick.</li>
<li><b>Grooming.</b> Brows cleaned up, beard shaped to your face, a clean line-up.</li>
<li><b>Posture and expression.</b> Standing straight and relaxing your face reads as confidence in every photo.</li>
<li><b>Style.</b> Clothes that fit beat expensive clothes that don't.</li></ul>
<h2>What to skip</h2>
<p>"Bone smashing," hard mewing claims, steroids, SARMs, DNP, crash diets and anything that promises to change your bone structure. They don't work, and several of them can seriously hurt you.</p>
<h2>Track it so you can see it</h2>
<p>Change is slow, so take the same photo every week or two. MOGGED lines your check-in photos up on your eyes and turns them into a glow-up video, so you can actually see the progress.</p>'''),
 dict(slug='glow-up-timelapse', title='Glow-Up Timelapse Maker: Turn Progress Pics Into a Video', h1='Turn your progress pics into a glow-up video',
  desc='Free glow-up timelapse maker: take a progress photo every week or two and MOGGED lines up your face and builds a vertical Day 1 to now before/after video for TikTok, Reels and Shorts.',
  cta='Start my glow-up', body='''
<p>Glow-up videos are everywhere, but making one by hand means lining up every photo yourself. MOGGED does it for you.</p>
<h2>How it works</h2>
<ol><li>Take a front-facing check-in photo every week or two. You can set a reminder.</li>
<li>Once you have two or more, tap <b>Make video</b>.</li>
<li>Your face is lined up on your eyes in every frame, so nothing jumps around, and each frame is labeled Day 1, Day 14 and so on.</li>
<li>It ends with a before / now split screen. Save it, share it, or post it as a Short.</li></ol>
<h2>Private by default</h2>
<p>Your check-in photos are private. The video is made on your own phone or laptop, and nobody sees it unless you post it.</p>
<h2>Tips for a better timelapse</h2>
<ul><li>Same spot, same light, same distance every time.</li><li>Neutral face, hair pulled back if you're tracking skin.</li><li>Be consistent for 8 to 12 weeks. That's when the change starts to show.</li></ul>'''),
 dict(slug='hairstyles', title='Best Hairstyles for Your Hair Type: Waves, Locs, Afros, Braids, Fades', h1='Hairstyles for every hair type',
  desc='Find hairstyles that work with your hair texture, from straight to 4C: fades, waves, locs, afros, twists, braids and more, with what to ask your barber for and how much upkeep each needs.',
  cta='Get hairstyles picked for me', body='''
<p>The best haircut for you depends on two things: your face shape and your hair texture. Most guides only cover straight hair. This one covers everyone.</p>
<h2>Fades and tapers</h2><p>Low, mid, high, burst and temple fades work on almost every texture. Tell your barber the fade height and the guard length on top. Upkeep: every 2 to 3 weeks to stay sharp.</p>
<h2>Waves (180 to 720)</h2><p>Need a short, even cut, daily brushing, a durag at night and patience through "wolfing." Waves that won't connect in the back usually need more brushing time there.</p>
<h2>Locs</h2><p>Start with comb coils, two-strand twists or freeform. Retwist every 4 to 8 weeks, avoid heavy product buildup and don't retwist too tight, which thins the roots.</p>
<h2>Afros, twist-outs and wash-and-go</h2><p>Moisture is everything: a leave-in, an oil or butter to seal, and a satin pillowcase or bonnet. A shape-up keeps an afro looking intentional.</p>
<h2>Braids and twists</h2><p>Box braids, knotless, cornrows and two-strand twists protect your ends. Don't install them too tight, and give your edges a break between installs.</p>
<h2>Straight and wavy hair</h2><p>Textured crops, French crops, middle parts, flows and side parts. Sea-salt spray or a matte paste adds texture without shine.</p>
<p>MOGGED's blueprint asks about your texture, length and the styles you like, then picks the ones that suit your face, with exactly what to ask for. You can also try styles on your own face.</p>'''),
 dict(slug='glow-up-plan', title='Free 30-Day Glow-Up Plan (Personalized)', h1='A glow-up plan built around you',
  desc='Get a free, personalized 30-day glow-up plan: hairstyles for your texture, a morning and night skin routine, grooming, workouts and posture, built from a 2-minute questionnaire.',
  cta='Build my free plan', body='''
<p>Generic glow-up lists tell everyone to "drink water and sleep." MOGGED asks 14 quick questions, like the look you're going for, your hair texture, skin type, time and budget, and builds a plan just for you.</p>
<h2>What's in your plan</h2>
<ul><li><b>Hairstyles</b> that suit your face and texture, with what to ask your barber or stylist for and how much upkeep each needs.</li>
<li><b>A morning, night and weekly routine</b> that fits the time you actually have.</li>
<li><b>Tips for each area</b> you picked: skin, hair, eye area, jawline, body, style, posture, confidence.</li>
<li><b>Product types, not brands</b>, matched to your budget.</li>
<li><b>Workouts</b> to start with, plus honest notes on what can and can't change.</li></ul>
<h2>Stay on it</h2>
<p>Daily challenges, streaks, XP and progress check-ins keep you going, and a glow-up video shows the result. Free, works on any phone, no app store needed.</p>'''),
]

CSS = '''*{box-sizing:border-box}body{margin:0;background:#000;color:#eee;font:17px/1.65 Inter,system-ui,sans-serif}a{color:#ff5050}
header,main,footer{max-width:760px;margin:0 auto;padding:0 20px}header{display:flex;justify-content:space-between;align-items:center;padding-top:18px}
.logo{font:32px Anton,Impact,sans-serif;color:#fff;text-decoration:none;letter-spacing:.02em}.logo i{color:#FF3030;font-style:normal}
h1{font:clamp(38px,8vw,62px)/1.02 Anton,Impact,sans-serif;margin:34px 0 14px;text-transform:uppercase}h2{font:28px Anton,Impact,sans-serif;margin:34px 0 8px;letter-spacing:.01em}h3{margin:20px 0 4px}
.lead{color:#bbb;font-size:19px}.cta{display:inline-block;background:#FF3030;color:#fff;font-weight:800;padding:15px 26px;border-radius:12px;text-decoration:none;margin:18px 0;box-shadow:0 0 30px rgba(255,48,48,.45)}
.small{color:#999;font-size:14px}.box{background:#0f0f0f;border:1px solid #2a2a2a;border-radius:16px;padding:22px;margin:36px 0;text-align:center}
nav.more{display:flex;flex-wrap:wrap;gap:8px}nav.more a{border:1px solid #333;border-radius:999px;padding:6px 12px;color:#ddd;text-decoration:none;font-size:14px}
footer{color:#777;font-size:14px;padding:30px 20px 50px}li{margin:4px 0}'''

def page(p):
    url = f"{SITE}/{p['slug']}/"
    others = ''.join(f'<a href="/{o["slug"]}/">{html.escape(o["h1"])}</a>' for o in PAGES if o is not p)
    ld = json.dumps({"@context":"https://schema.org","@type":"WebPage","name":p['title'],"description":p['desc'],"url":url,
                     "isPartOf":{"@type":"WebApplication","name":"MOGGED.","url":SITE+"/","applicationCategory":"LifestyleApplication","operatingSystem":"Any (web browser)","offers":{"@type":"Offer","price":"0","priceCurrency":"USD"}}})
    cta = f'<a class="cta" href="/?utm_source=guide&amp;utm_campaign={p["slug"]}">{html.escape(p["cta"])} →</a>'
    return f'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(p['title'])} | MOGGED.</title><meta name="description" content="{html.escape(p['desc'])}">
<link rel="canonical" href="{url}"><meta name="theme-color" content="#000000"><link rel="icon" href="/icons/icon-192.png">
<meta property="og:type" content="article"><meta property="og:site_name" content="MOGGED."><meta property="og:url" content="{url}">
<meta property="og:title" content="{html.escape(p['title'])}"><meta property="og:description" content="{html.escape(p['desc'])}"><meta property="og:image" content="{SITE}/og.jpg">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="{SITE}/og.jpg">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&family=Inter:wght@400;700;800&display=swap">
<style>{CSS}</style><script type="application/ld+json">{ld}</script></head><body>
<header><a class="logo" href="/">MOGGED<i>.</i></a><a href="/" class="small">Open the app</a></header>
<main><h1>{html.escape(p['h1'])}</h1><p class="lead">{html.escape(p['desc'])}</p>{cta}
{p['body']}
<div class="box"><h2 style="margin-top:0">Try it free</h2><p class="small">Works on any phone or laptop. No download, no app store.</p>{cta}</div>
<h2>More guides</h2><nav class="more">{others}</nav></main>
<footer>MOGGED. · Rate. Improve. Compete. Mog. · <a href="/">moggedapp.github.io</a></footer></body></html>'''

for p in PAGES:
    os.makedirs(os.path.join(ROOT, p['slug']), exist_ok=True)
    open(os.path.join(ROOT, p['slug'], 'index.html'), 'w').write(page(p))
urls = [SITE + '/'] + [f"{SITE}/{p['slug']}/" for p in PAGES]
open(os.path.join(ROOT, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    ''.join(f'  <url><loc>{u}</loc><lastmod>{TODAY}</lastmod></url>\n' for u in urls) + '</urlset>\n')
open(os.path.join(ROOT, 'robots.txt'), 'w').write(f'User-agent: *\nAllow: /\nDisallow: /dev.html\n\nSitemap: {SITE}/sitemap.xml\n')
print('wrote', len(PAGES), 'guide pages + sitemap.xml + robots.txt')
