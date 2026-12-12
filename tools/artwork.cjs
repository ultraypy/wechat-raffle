// Rebuild the small local illustrations with Node and sharp.
const sharp = require('sharp')
const fs = require('node:fs')
const path = require('node:path')
const out = path.join(__dirname, '../miniprogram/assets')
fs.mkdirSync(out, { recursive: true })
function paint(file, w, h, svg, scale = 2) {
  const source = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w*scale + '" height="' + h*scale + '" viewBox="0 0 ' + w + ' ' + h + '">' + svg + '</svg>'
  return sharp(Buffer.from(source)).png({palette:true, quality:98, colours:256}).toFile(path.join(out, file+'.png'))
}

const gradients = [
  ['box','#ff7562','#f53124'],['side','#f9432e','#cb170e'],
  ['top','#ffa881','#ff4a2f'],['gold','#fff19a','#ffad10'],
  ['darkgold','#ffbd29','#fa7900'],['lid','#ff8a65','#ff3525']
].map(([name,a,b]) => '<linearGradient id="'+name+'" x2="30%" y2="100%"><stop stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient>').join('')
const spark = '<path d="M0 -13 Q1 -2 10 0 Q1 2 0 13 Q-1 2 -10 0 Q-1 -2 0 -13"/>'
const box = `<defs>${gradients}</defs>
<ellipse cx="129" cy="197" rx="72" ry="8" fill="#f79646" opacity=".23"/>
<g transform="rotate(9 128 119)" stroke-linejoin="round">
<path fill="url(#side)" d="M150 103L203 79 201 157Q201 163 194 167L154 188Q149 191 142 189Z"/>
<path fill="url(#box)" d="M55 91L151 106 150 186Q150 192 143 191L61 178Q55 177 55 170Z"/>
<path d="M94 99L114 102 114 186 94 183Z" fill="url(#gold)"/>
<path d="M171 102L184 96 183 173 170 180Z" fill="url(#darkgold)"/>
<path fill="#a21e0d" opacity=".25" d="M55 109L151 124 202 97 202 110 150 136 55 119Z"/>
<path d="M48 82L95 57Q100 54 108 55L205 67Q211 68 210 73L157 105Q151 109 143 107L46 90Z" fill="url(#top)"/>
<path d="M46 87Q46 83 51 84L150 99 151 129 51 114Q46 113 46 108Z" fill="url(#lid)"/>
<path d="M147 100L207 68Q211 68 211 72L211 95Q211 98 207 100L154 128Q152 130 147 129Z" fill="url(#side)"/>
<path d="M91 90L144 60 165 62 113 94 113 123 91 120Z" fill="url(#gold)"/>
<path d="M168 89L184 81 184 112 168 121Z" fill="url(#darkgold)"/>
<path d="M65 73L83 64 184 81 168 90Z" fill="#ffda55"/>
<path d="M51 85L146 100Q150 101 155 98L205 71" fill="none" stroke="#fff" opacity=".44" stroke-width="2"/>
<g fill="#61211b"><ellipse cx="77" cy="146" rx="4" ry="6"/><ellipse cx="130" cy="154" rx="4" ry="6"/></g>
<path d="M94 153Q100 166 111 156" fill="none" stroke="#61211b" stroke-width="4" stroke-linecap="round"/>
<g fill="#ffae87"><ellipse cx="69" cy="155" rx="7" ry="4"/><ellipse cx="136" cy="164" rx="7" ry="4"/></g>
<path d="M124 75Q96 82 69 69Q57 62 65 42Q73 20 94 33Q112 45 124 75" fill="url(#gold)"/>
<path d="M114 70Q92 69 77 61Q70 56 77 47Q84 40 96 51Z" fill="url(#darkgold)"/>
<path d="M125 73Q135 23 163 22Q186 21 190 44Q194 67 125 76" fill="url(#gold)"/>
<path d="M139 64Q155 36 170 37Q181 40 175 50Q168 59 139 64" fill="url(#darkgold)"/>
<path d="M125 76Q97 68 86 92L78 82 66 82Q86 63 122 65M126 69Q153 53 180 64L171 70 177 80Q153 69 128 78" fill="url(#gold)"/>
<rect x="110" y="57" width="29" height="25" rx="9" transform="rotate(-10 124 70)" fill="url(#gold)"/>
<g stroke="#fff9bd" stroke-width="4" fill="none" stroke-linecap="round"><path d="M73 38Q83 26 99 42M139 44Q153 23 166 26M115 65L127 62"/></g>
</g>
<g fill="#ffa509"><g transform="translate(34 59) scale(1.2)">${spark}</g><g transform="translate(220 157)">${spark}</g><g transform="translate(37 157) scale(.66)">${spark}</g></g>
<g fill="#fffceb"><g transform="translate(64 97) scale(.76)">${spark}</g><g transform="translate(207 52)">${spark}</g><g transform="translate(115 20) scale(.66)">${spark}</g></g>
<g fill="none" stroke-width="6" stroke-linecap="round"><path d="M18 125Q31 124 27 110Q24 100 14 109Q6 117 9 95" stroke="#ff7d57"/><path d="M220 90Q235 89 232 78Q228 68 240 67" stroke="#23bba0"/><path d="M53 28L50 22M212 122L221 119" stroke="#f76143"/><path d="M49 184L39 190M191 26L196 18" stroke="#40bbac"/></g>`

const plate = s => '<g stroke-linecap="round" stroke-linejoin="round">'+s+'</g>'
const icons = {
  cup: `<rect width="88" height="88" rx="23" fill="#ffebcc"/>
    <g transform="rotate(9 44 44)"><path d="M46 22L55 10" stroke="#397964" stroke-width="6"/><path fill="#fffcf1" d="M19 27L26 69Q27 76 34 76H54Q61 76 62 69L69 27Z"/><path fill="#d28b51" d="M21 36H67L62 63H25Z"/><path fill="#a35939" d="M20 29L21 36H67L68 29Z"/><rect fill="#487865" x="16" y="22" width="56" height="10" rx="4"/><path d="M22 23L25 17H63L66 23" fill="#589480"/><ellipse fill="#fff3c6" cx="44" cy="49" rx="11" ry="11"/><ellipse fill="#874632" cx="44" cy="49" rx="5" ry="8" transform="rotate(35 44 49)"/><path d="M48 43Q41 46 45 50L40 55" fill="none" stroke="#ffd899" stroke-width="1.6"/></g>`,
  cake: `<rect width="88" height="88" rx="23" fill="#ffe1df"/>
    <path d="M15 39L71 32V66L15 71Z" fill="#ffb548"/><path d="M15 56L71 50" stroke="#fff6dd" stroke-width="7"/><path d="M15 38L49 22Q69 23 72 32L15 39" fill="#fffdf3"/><path d="M15 38L72 32V43Q61 50 54 41Q45 52 34 43Q24 54 15 47Z" fill="#fff4d2"/><path d="M36 21Q36 12 45 16Q59 12 56 23Q54 31 45 34Q36 29 36 21" fill="#ff4638"/><path d="M45 15L40 10L47 12L54 9L51 17Z" fill="#439775"/><g fill="#ffe5aa"><circle cx="42" cy="21" r="1.7"/><circle cx="51" cy="22" r="1.7"/><circle cx="46" cy="27" r="1.7"/></g>`,
  ticket:`<rect width="88" height="88" rx="23" fill="#e0f4e7"/><g transform="rotate(-16 44 44)"><path d="M12 23H76V37A7 7 0 0 0 76 51V65H12V51A7 7 0 0 0 12 37Z" fill="#19a78d"/><path d="M57 23V65" stroke="#ddfff5" stroke-width="3" stroke-dasharray="4 5"/><path d="M36 29L41 38 51 40 44 47 46 57 36 52 27 57 29 47 22 40 32 38Z" fill="#ffeb92"/></g>`,
  gift:'<rect width="88" height="88" rx="23" fill="#ffeadb"/><g transform="translate(2 8) scale(.34)">'+box+'</g>'
}
const faces = [
 ['#ffdf9b','#ffb94b','cat'],['#c5ecde','#faf8ef','bun'],['#ffd6d0','#b87352','bear'],
 ['#d6defe','#f8f4e9','panda'],['#ffe5c2','#fffcf6','dog'],['#e8ddff','#aca1d2','cat'],
 ['#ffe0aa','#fff6d5','bear'],['#fbd6ef','#fffafc','bun']
]
function face([bg,color,kind]){
 const ears = {cat:'M13 40L15 14Q16 11 19 13L37 25H48L66 13Q70 10 71 16L73 41',
 bun:'M23 34Q7 3 23 3Q32 3 38 29H48Q53 1 64 3Q79 5 63 36',
 bear:'M12 38A13 13 0 1 1 33 24H54A13 13 0 1 1 75 38',
 dog:'M13 58Q-7 19 29 21H62Q90 22 74 58',
 panda:'M12 38A14 14 0 1 1 34 24H54A14 14 0 1 1 75 38'}[kind]
 return `<defs><clipPath id="c"><circle cx="44" cy="44" r="44"/></clipPath></defs><g clip-path="url(#c)"><rect width="88" height="88" fill="${bg}"/><g transform="translate(1 5) rotate(-5 43 47)"><path d="${ears}" fill="${kind==='panda'?'#493932':kind==='dog'?'#a55b35':color}"/><ellipse cx="43" cy="56" rx="34" ry="35" fill="${color}"/>${kind==='panda'?'<g fill="#513e39"><ellipse rx="10" ry="12" cx="27" cy="47"/><ellipse rx="10" ry="12" cx="59" cy="47"/></g>':''}<g fill="${kind==='panda'?'#fff':'#422d23'}"><ellipse cx="28" cy="47" rx="3.2" ry="4.5"/><ellipse cx="58" cy="47" rx="3.2" ry="4.5"/></g><g fill="#ff9186"><ellipse cx="21" cy="58" rx="6" ry="3.6"/><ellipse cx="65" cy="58" rx="6" ry="3.6"/></g><path d="M36 56Q39 62 43 56Q47 62 50 56M43 56V53" fill="none" stroke="#412f29" stroke-width="2.4"/><ellipse cx="43" cy="52" rx="4.1" ry="3.1" fill="#412f29"/></g></g>`
}
async function build() {
 await paint('hero',250,216,box,2.5)
 await paint('cover',500,400,'<rect width="500" height="400" fill="#ffe4bd"/><g transform="translate(35 10) scale(1.72)">'+box+'</g>')
 for (const [name,s] of Object.entries(icons)) await paint(name,88,88,plate(s))
 for (const [i,s] of faces.entries()) await paint('friend'+i,88,88,plate(face(s)))
 await paint('share',32,32,plate('<path d="M5 26Q4 12 18 10V4L29 14 18 24V18Q10 18 5 26Z" stroke="#d83e23" stroke-width="2.5" fill="none"/>'))
}
build().catch(error => {console.error(error);process.exitCode=1})
