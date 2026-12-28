const progress = document.querySelector('.progress');
const menuButton = document.querySelector('.menu-button');
const nav = document.querySelector('.nav');
const hero = document.querySelector('.hero');
const about = document.querySelector('#about');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

menuButton.addEventListener('click', () => {
    const opened = nav.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(opened));
});
nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
    nav.classList.remove('open');
    menuButton.setAttribute('aria-expanded', 'false');
}));

/* ===== Transition « service » (liens du menu) ===== */
const serve = document.createElement('div');
serve.className = 'serve';
serve.setAttribute('aria-hidden', 'true');
serve.innerHTML = '<div class="serve-shade"></div><div class="serve-wipe"></div><div class="serve-ball"></div>';
document.body.appendChild(serve);
const [shade, wipe, serveBall] = serve.children;
let busy = false;

const play = (el, frames, duration, easing = 'linear') =>
    el.animate(frames, {duration, easing, fill: 'forwards'}).finished;

async function serveTo(target) {
    busy = true;
    serve.classList.add('active');
    const h = window.innerHeight;
    const at = (y, turn, sx = 1, sy = 1) => `translateY(${y}px) rotate(${turn}deg) scale(${sx},${sy})`;
    const circle = r => `circle(${r} at 50% 68%)`;
    try {
        play(shade, [{opacity: 0}, {opacity: .75}], 500);
        await play(serveBall, [{opacity: 1, transform: at(h, 0)}, {
            opacity: 1,
            transform: at(h * .12, 360)
        }], 560, 'cubic-bezier(.15,.7,.4,1)');
        await play(serveBall, [{opacity: 1, transform: at(h * .12, 360)}, {
            opacity: 1,
            transform: at(h * .68 - 32, 720, .9, 1.15)
        }], 360, 'cubic-bezier(.6,0,1,.6)');
        play(serveBall, [{opacity: 1, transform: at(h * .68 - 24, 720, 1.5, .7)}, {
            opacity: 0,
            transform: at(h * .68 - 24, 720, 2, .5)
        }], 160);
        await play(wipe, [{clipPath: circle('0%')}, {clipPath: circle('150%')}], 340, 'cubic-bezier(.5,0,.8,.6)');
        window.scrollTo({top: target === hero ? 0 : target.offsetTop, behavior: 'instant'});
        render(true);
        shade.getAnimations().forEach(a => a.cancel());
        await play(wipe, [{clipPath: 'inset(0 0 0 0)'}, {clipPath: 'inset(0 0 100% 0)'}], 460, 'cubic-bezier(.7,0,.2,1)');
    } finally {
        serve.querySelectorAll('*').forEach(el => el.getAnimations().forEach(a => a.cancel()));
        serve.classList.remove('active');
        busy = false;
    }
}

/* ===== Accueil → à propos : zoom sur la balle, puis la page arrive ===== */
const courtBall = document.querySelector('.ball');
const ball = document.createElement('div');
ball.className = 'focus-ball';
ball.setAttribute('aria-hidden', 'true');
document.body.appendChild(ball);
let intro, from = null, shown = 0, frame = 0;

const clamp = v => Math.min(1, Math.max(0, v));
const ease = v => v * v * (3 - 2 * v);
const mix = (a, b, t) => a + (b - a) * t;

function layout() {
    const h = hero.offsetHeight;
    intro.style.height = h * 2.8 + 'px';      // plus grand = passage plus lent
    about.style.marginTop = -h + 'px';
    from = null;
    render(true);
}

function render(instant) {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.width = (max > 0 ? window.scrollY / max * 100 : 0) + '%';
    if (!intro) return;
    const end = about.offsetTop;
    const goal = clamp(window.scrollY / end);
    // on rattrape le défilement en douceur
    shown = instant === true || Math.abs(goal - shown) < .001 ? goal : mix(shown, goal, .11);
    const w = window.innerWidth, h = window.innerHeight;
    const zoom = ease(clamp(shown / .45));          // 1. focus sur la balle
    const leave = ease(clamp((shown - .5) / .5));   // 2. la balle part, la page arrive

    if (shown === 0) from = null;
    else if (!from) {
        const r = courtBall.getBoundingClientRect();
        from = {x: r.left + r.width / 2, y: r.top + r.height / 2, s: r.width / 200};
    }
    courtBall.style.animationPlayState = from ? 'paused' : '';
    courtBall.style.visibility = from ? 'hidden' : '';
    ball.style.visibility = from && shown < .999 ? 'visible' : 'hidden';
    if (from) {
        // arrivée : exactement la place et la taille de la petite balle
        const small = w <= 800 ? 18 : 26, edge = w <= 800 ? 3 : 5;
        const {x: endX, y: endY} = dockPoint();
        const x = mix(mix(from.x, w / 2, zoom), endX, leave);
        const y = mix(mix(from.y, h / 2, zoom), endY, leave) - Math.sin(leave * Math.PI) * h * .12;
        const size = mix(from.s, Math.min(1.5, w / 300), zoom) * 1;
        const shrink = mix(size, small / 200, leave);
        ball.style.transform = `translate(${x}px,${y}px) scale(${shrink}) rotate(${mix(zoom * 160, end * .6 + 720, leave)}deg)`;
    }
    hero.querySelectorAll('.hero-inner, .court-art, .hero-index, .hero-scroll').forEach(el => {
        el.style.filter = zoom ? `blur(${zoom * 7}px)` : '';
        el.style.opacity = zoom ? 1 - zoom * .6 : '';
        el.style.scale = zoom ? 1 + zoom * .1 : '';
    });
    // la page « À propos » entre par la droite, puis reste en place
    about.style.transform = goal < 1 || shown < .999
        ? `translate(${(1 - leave) * w}px, ${-Math.max(0, end - window.scrollY)}px)` : '';

    cancelAnimationFrame(frame);
    if (shown !== goal) frame = requestAnimationFrame(render);
}

// défilement automatique et fluide (flèche du bas, « Faites défiler »)
const STEP_SIZE = .7, STEP_TIME = 1600;   // pas suivant : part de l'écran et durée (ms)
const GLIDE_TIME = 3000;   // durée du passage à la deuxième page (ms)
let gliding = 0, swallowWheel = false;
const stopGlide = () => {
    cancelAnimationFrame(gliding);
    gliding = 0;
};

function glide(to = about.offsetTop, duration = GLIDE_TIME) {
    if (gliding) return;
    swallowWheel = true;
    const start = window.scrollY, distance = to - start;
    const t0 = performance.now();
    const step = now => {
        const t = clamp((now - t0) / duration);
        window.scrollTo(0, start + distance * (1 - Math.cos(Math.PI * t)) / 2);   // départ et arrivée en douceur
        gliding = t < 1 ? requestAnimationFrame(step) : 0;
    };
    gliding = requestAnimationFrame(step);
}

if (!reduceMotion) {
    document.documentElement.classList.add('cine');
    intro = document.createElement('div');
    hero.before(intro);
    intro.appendChild(hero);
    layout();
    window.addEventListener('resize', layout);
    window.addEventListener('touchmove', event => {
        if (gliding) event.preventDefault();
    }, {passive: false});
    window.addEventListener('keydown', event => {
        const space = event.key === ' ';
        const goesDown = ['ArrowDown', 'PageDown'].includes(event.key) || (space && !event.shiftKey);
        const goesUp = ['ArrowUp', 'PageUp'].includes(event.key) || (space && event.shiftKey);
        if (gliding && (goesDown || goesUp || event.key === 'Home' || event.key === 'End')) {
            event.preventDefault();
            return;
        }
        if (!(goesDown || goesUp) || event.altKey || event.ctrlKey || event.metaKey || (event.shiftKey && !space)) return;
        if (space && event.target.closest('button, input, textarea, select')) return;
        if (busy) return;
        const y = window.scrollY, second = about.offsetTop;
        if (goesDown && y < second - 2) {
            event.preventDefault();
            glide(second);
        } else if (goesUp && y > 2 && y <= second + 2) {
            event.preventDefault();
            glide(0);
        } else if (space || event.key === 'PageDown' || event.key === 'PageUp') {
            // plus bas dans le site : on glisse d'un pas au lieu de sauter
            event.preventDefault();
            const max = document.documentElement.scrollHeight - window.innerHeight;
            const step = window.innerHeight * STEP_SIZE;
            let to = goesDown ? Math.min(max, y + step) : Math.max(second, y - step);
            // on s'arrête quand la barre sombre est bien visible, pour voir la balle atterrir
            const landing = projects.offsetTop + projects.offsetHeight - window.innerHeight * .7;
            if (goesDown && y < landing - 2 && to > landing - 150) to = landing;
            if (Math.abs(to - y) > 2) glide(to, STEP_TIME);
        }
    });
}
window.addEventListener('scroll', () => {
    cancelAnimationFrame(frame);
    render();
}, {passive: true});
render(true);

document.querySelectorAll('a[href^="#"], .hero-scroll').forEach(link => link.addEventListener('click', event => {
    if (reduceMotion || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const hash = link.getAttribute('href') || '#about';
    event.preventDefault();
    if (busy) return;
    stopGlide();
    history.pushState(null, '', hash);
    if (hash === '#about' && window.scrollY < about.offsetTop) glide();
    else serveTo(document.querySelector(hash));
}));

/* ===== Apparitions ===== */
if (!reduceMotion && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        observer.unobserve(entry.target);
    }), {threshold: .08});
    document.querySelectorAll('.section-heading, .project, .skill-group, .contact-content')
        .forEach((el, i) => {
            el.classList.add('reveal');
            if (i % 2) el.classList.add('from-right');
            observer.observe(el);
        });
}

/* ===== Échange sur le court ===== */
const ballShadow = document.querySelector('.ball-shadow');
// points de l'échange : [côté, profondeur, hauteur] ; frappe, rebond, frappe, rebond
const rally = [[-2.5, 1, 1], [1.6, 18.5, 0], [2.6, 23, 1], [-1.2, 5.5, 0]];
const durations = [1.05, .42, 1.05, .42];
const arcs = [2.4, .35, 2.4, .35];
let rallyTime = 0, previous = null;

function drawRally() {
    let t = rallyTime % 2.94, i = 0;
    while (t > durations[i]) t -= durations[i++];
    const u = t / durations[i], a = rally[i], b = rally[(i + 1) % 4];
    const x = mix(a[0], b[0], u), y = mix(a[1], b[1], u);
    const z = mix(a[2], b[2], u) + arcs[i] * 4 * u * (1 - u);
    const d = y + 12;
    const left = (400 + 766 * x / d) / 8 + '%';
    const size = Math.max(2.4, 62 / d);
    courtBall.style.left = ballShadow.style.left = left;
    courtBall.style.top = (-100 + 766 * (9 - z) / d) / 5.2 + '%';
    courtBall.style.width = size + '%';
    courtBall.style.rotate = rallyTime * 420 + 'deg';
    ballShadow.style.top = (-100 + 766 * 9 / d) / 5.2 + '%';
    ballShadow.style.width = size + '%';
    ballShadow.style.opacity = courtBall.style.visibility === 'hidden' ? 0 : .55 - z * .1;
}

function animateRally(now) {
    // en pause pendant le zoom sur la balle
    if (previous !== null && courtBall.style.visibility !== 'hidden') rallyTime += Math.min(.05, (now - previous) / 1000);
    previous = now;
    drawRally();
    moveSideBall();
    requestAnimationFrame(animateRally);
}

if (reduceMotion) {
    rallyTime = .4;
    drawRally();
} else requestAnimationFrame(animateRally);

/* ===== Balle le long de la barre de défilement (projets) ===== */
const projects = document.querySelector('#projects');
const sideBall = document.createElement('div');
sideBall.className = 'follow-ball';
sideBall.setAttribute('aria-hidden', 'true');
document.body.appendChild(sideBall);

let speed = 0, rollClock = 0;

const header = document.querySelector('.header');
const contact = document.querySelector('#contact');
const court = document.querySelector('.match-court');
const courtGroup = court.querySelector('g');
const matchBall = court.querySelector('.match-ball');
const matchShadow = court.querySelector('.match-shadow');
// points de l'échange vu du dessus (repère du terrain)
const SHOTS = [[95, 25], [-102, -22], [98, -30], [-96, 30]];
let travel = 0, lastY = window.scrollY, angle = 0;   // distance roulée le long du trajet
let mode = 'side', modeAt = 0, start = {x: 0, y: 0}, pos = null;

// place de la balle rangée dans l'entête, à droite de « Contact »
function dockPoint() {
    const header = document.querySelector('.header');
    // tout au bord droit, pour ne pas passer sur le texte
    const gap = window.innerWidth > 800 ? 16 : 11;
    return {x: document.documentElement.clientWidth - gap, y: header.offsetHeight / 2};
}

const along = (a, b, t) => ({x: mix(a.x, b.x, ease(clamp(t))), y: mix(a.y, b.y, ease(clamp(t)))});

function drawMatch(seconds) {
    const i = Math.floor(seconds) % SHOTS.length, u = seconds % 1;
    const a = SHOTS[i], b = SHOTS[(i + 1) % SHOTS.length];
    const x = mix(a[0], b[0], u), y = mix(a[1], b[1], u), height = Math.sin(Math.PI * u);
    matchShadow.setAttribute('cx', x);
    matchShadow.setAttribute('cy', y);
    matchBall.setAttribute('cx', x);
    matchBall.setAttribute('cy', y - height * 9);
    matchBall.setAttribute('r', 4 + height * 2);
}

function moveSideBall() {
    const h = window.innerHeight, now = performance.now();
    const size = sideBall.offsetWidth, half = size / 2;
    const dt = Math.min(.033, (now - rollClock) / 1000);
    rollClock = now;
    const box = projects.getBoundingClientRect();
    const dock = dockPoint();
    const y = window.scrollY, max = document.documentElement.scrollHeight - h;
    const name = document.querySelector('.logo small').getBoundingClientRect();
    const hit = {x: name.right + half, y: name.top + name.height / 2};
    const cta = document.querySelector('.nav-cta').getBoundingClientRect();
    const endX = window.innerWidth > 800 ? cta.left - half - 4 : dock.x;
    const leg1 = dock.x - hit.x, leg2 = endX - hit.x, total = leg1 + leg2;

    // un seul roulement : de la pose sur la ligne (start) au terrain (end), à allure régulière
    const top = box.top + y, slope = (h - 50 - dock.y) / box.height;
    const landing = (top + box.height - dock.y - half - slope * (h / 2 - top)) / (slope + 1);
    const inHeader = y + box.bottom - header.offsetHeight - size;
    const end = Math.max(landing + 2, Math.min(max - 2, y + court.getBoundingClientRect().top - h * .5));
    const hitAt = Math.min(end - 1, Math.max(inHeader + 40, mix(landing, end, leg1 / total)));
    const goal = y < hitAt
        ? leg1 * clamp((y - landing) / (hitAt - landing))
        : leg1 + leg2 * clamp((y - hitAt) / (end - hitAt));

    // inertie : la vitesse monte et descend progressivement
    if (Math.abs(y - lastY) > h) {          // saut par le menu : on se replace directement
        travel = goal;
        speed = 0;
    } else {
        speed += (30 * (goal - travel) - 11 * speed) * dt;
        travel = Math.max(0, Math.min(total, travel + speed * dt));
    }

    let next = !reduceMotion && y >= end - 1 ? 'contact' : 'side';
    if (next === 'contact' && mode === 'side' && travel < total - size) next = 'side';   // elle finit d'arriver
    if (next !== mode || !pos) {
        modeAt = now;
        start = pos || dock;
        mode = next;
    }
    const t = now - modeAt;
    let p = dock, sx = 1, sy = 1, scale = 1, white = false, hidden = false, rolling = false;

    if (mode === 'side') {
        // rangée dans l'entête, elle tombe à partir des projets, puis roule
        const fall = clamp((h / 2 - box.top) / box.height);
        const free = dock.y + fall * (h - 50 - dock.y);
        const line = box.bottom - half;
        rolling = travel > 1 || (fall > 0 && free >= line);
        if (travel <= leg1) {
            const floor = Math.max(line, hit.y);
            p = {
                x: dock.x - travel,
                y: travel > 1 ? floor : Math.max(hit.y, Math.min(free, line > dock.y ? line : free))
            };
        } else {
            p = {
                x: hit.x + travel - leg1,
                y: mix(hit.y, header.offsetHeight - half - 2, ease(clamp((travel - leg1) / 200)))
            };
        }
        if (y < landing) p.y = free;
        const k = Math.max(0, 1 - Math.abs(travel - leg1) / size);   // écrasement contre le nom
        sx = 1 - .3 * k;
        sy = 1 + .2 * k;
        // lisse la hauteur, pour éviter tout à-coup
        if (pos) p.y = mix(pos.y, p.y, Math.min(1, dt * 18));
    } else {
        // elle descend depuis la gauche de « Contact » sur le terrain, puis échange
        const target = new DOMPoint(...SHOTS[0]).matrixTransform(courtGroup.getScreenCTM());
        const u = clamp(t / 900);
        p = {x: mix(start.x, target.x, ease(u)), y: mix(start.y, target.y, u * u)};
        scale = mix(1, .4, u);
        white = u > .55;
        hidden = u >= 1;
    }
    court.classList.toggle('playing', reduceMotion || (mode === 'contact' && t >= 900));
    drawMatch(mode === 'contact' ? Math.max(0, t - 900) / 1000 : 0);
    // la rotation suit le chemin réellement parcouru
    angle += pos ? (p.x - pos.x) / half * 180 / Math.PI + (rolling ? 0 : (y - lastY) * .6) : 0;
    lastY = y;
    const turn = angle;
    pos = p;
    sideBall.style.transform = `translate(${p.x - half - sideBall.offsetLeft}px,${p.y - half}px) scale(${sx * scale},${sy * scale}) rotate(${turn}deg)`;
    sideBall.classList.toggle('white', white);
    sideBall.classList.toggle('rolling', rolling);
    sideBall.classList.toggle('visible', shown >= .999 && !hidden);
}

window.addEventListener('scroll', moveSideBall, {passive: true});
window.addEventListener('resize', moveSideBall);
moveSideBall();

/* ===== Défilement doux à vitesse limitée (molette et pavé tactile) ===== */
const MAX_SPEED = 1600;   // pixels par seconde : baisse ce nombre pour ralentir
let goalY = 0, currentY = 0, lastTime = 0, smoothing = 0, lastWheelAt = 0;

function stopSmooth() {
    cancelAnimationFrame(smoothing);
    smoothing = 0;
}

function smoothStep(now) {
    // si la page a bougé autrement (barre de défilement, menu, clavier), on s'arrête
    if (busy || Math.abs(window.scrollY - currentY) > 3) {
        smoothing = 0;
        return;
    }
    const dt = Math.min(.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    const distance = goalY - currentY;
    const limit = MAX_SPEED * dt;
    currentY += Math.max(-limit, Math.min(limit, distance * Math.min(1, dt * 8)));
    if (Math.abs(goalY - currentY) < 1) currentY = goalY;
    window.scrollTo(0, currentY);
    smoothing = currentY === goalY ? 0 : requestAnimationFrame(smoothStep);
}

if (!reduceMotion) {
    window.addEventListener('wheel', event => {
        if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;   // zoom, côté
        event.preventDefault();
        const pause = event.timeStamp - lastWheelAt;
        lastWheelAt = event.timeStamp;
        if (busy || gliding) return;
        if (swallowWheel && pause < 200) return;
        swallowWheel = false;
        const y = window.scrollY, second = about.offsetTop;
        const down = event.deltaY > 0 && y < second - 2;
        const up = event.deltaY < 0 && y > 2 && y <= second + 2;
        if (down || up) {
            stopSmooth();
            glide(down ? second : 0);
            return;
        }
        const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
        if (!smoothing) goalY = currentY = window.scrollY;
        const max = document.documentElement.scrollHeight - window.innerHeight;
        // on ne prend pas plus de 500 px d'avance sur la page
        goalY = Math.max(0, currentY - 500, Math.min(max, currentY + 500, goalY + event.deltaY * unit));
        if (currentY > second + 2 && goalY < second) {
            goalY = second;
            swallowWheel = true;
        }
        if (!smoothing) {
            lastTime = performance.now();
            smoothing = requestAnimationFrame(smoothStep);
        }
    }, {passive: false});
    window.addEventListener('mousedown', stopSmooth);
    window.addEventListener('keydown', stopSmooth);
}

/* ===== Carrousels des projets ===== */
// Pour ajouter une image : mets-la dans assets/projets/ et ajoute une ligne [fichier, légende].
// L'ordre des trois listes suit l'ordre des projets dans la page.
const GALLERIES = [
    [ // Stage CEGIM : 3 extraits de code
        ['cegim-code-1.png', 'Extrait du code 1'],
        ['cegim-code-2.png', 'Extrait du code 2'],
        ['cegim-code-3.png', 'Extrait du code 3'],
    ],
    [ // AlumnIUT : 2 vues de l'interface et 2 extraits de code
        ['alumniut-interface-1.png', 'Interface 1'],
        ['alumniut-interface-2.png', 'Interface 2'],
        ['alumniut-code-1.png', 'Extrait du code 1'],
        ['alumniut-code-2.png', 'Extrait du code 2'],
    ],
    [ // Dominion : 1 vue de l'interface et 1 extrait de code
        ['dominion-interface.png', 'Interface'],
        ['dominion-code.png', 'Extrait du code'],
    ],
];

function element(tag, className, parent) {
    const el = document.createElement(tag);
    el.className = className;
    parent.appendChild(el);
    return el;
}

// vue agrandie (clic sur une image)
const zoomView = element('dialog', 'zoom-view', document.body);
const zoomImage = element('img', '', zoomView);
let zoomList = [], zoomAt = 0, zoomFollow = null;
const [zoomPrevious, zoomNext] = [['prev', '❮', 'Image précédente'], ['next', '❯', 'Image suivante']].map(([side, sign, label]) => {
    const button = element('button', 'zoom-arrow ' + side, zoomView);
    button.type = 'button';
    button.textContent = sign;
    button.setAttribute('aria-label', label);
    return button;
});

function zoomShow(i) {
    zoomAt = (i + zoomList.length) % zoomList.length;
    const img = zoomList[zoomAt];
    zoomImage.src = img.src;
    zoomImage.alt = img.alt;
    zoomPrevious.hidden = zoomNext.hidden = zoomList.length < 2;
    zoomFollow(img);   // le petit carrousel suit
}

zoomView.addEventListener('click', event => {
    if (event.target === zoomPrevious) zoomShow(zoomAt - 1);
    else if (event.target === zoomNext) zoomShow(zoomAt + 1);
    else zoomView.close();
});
zoomView.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'ArrowLeft') zoomShow(zoomAt - 1);
    if (event.key === 'ArrowRight') zoomShow(zoomAt + 1);
});
let zoomTouch = 0;
zoomView.addEventListener('touchstart', e => zoomTouch = e.touches[0].clientX, {passive: true});
zoomView.addEventListener('touchend', e => {
    const move = e.changedTouches[0].clientX - zoomTouch;
    if (Math.abs(move) > 40) zoomShow(zoomAt + (move < 0 ? 1 : -1));
}, {passive: true});

document.querySelectorAll('#projects .project').forEach((project, n) => {
    const images = GALLERIES[n];
    if (!images || !images.length) return;
    project.querySelector('.project-decoration')?.remove();
    const title = project.querySelector('h3').textContent.trim();
    const carousel = element('div', 'carousel', project);
    const frame = element('div', 'carousel-frame', carousel);
    const track = element('div', 'carousel-track', frame);
    const bar = element('div', 'carousel-bar', carousel);

    images.forEach(([file, caption]) => {
        const slide = element('div', 'carousel-slide', track);
        const img = element('img', '', slide);
        img.alt = `${caption} : ${title}`;
        img.addEventListener('error', () => {   // image pas encore ajoutée
            img.remove();
            element('p', 'carousel-empty', slide).textContent = `Ajoute ton image : assets/projets/${file}`;
        });
        img.addEventListener('click', () => {
            zoomList = [...track.querySelectorAll('img')];
            zoomFollow = current => show([...track.children].indexOf(current.parentElement));
            zoomShow(zoomList.indexOf(img));
            zoomView.showModal();
        });
        img.src = 'assets/projets/' + file;
    });

    let index = 0;
    const previous = element('button', 'carousel-arrow', bar);
    const text = element('span', 'carousel-caption', bar);
    const next = element('button', 'carousel-arrow', bar);
    previous.type = next.type = 'button';
    previous.textContent = '❮';
    next.textContent = '❯';
    previous.setAttribute('aria-label', 'Image précédente');
    next.setAttribute('aria-label', 'Image suivante');

    function show(i) {
        index = (i + images.length) % images.length;
        track.style.transform = `translateX(${-index * 100}%)`;
        text.textContent = `${images[index][1]} · ${index + 1} / ${images.length}`;
    }

    previous.addEventListener('click', () => show(index - 1));
    next.addEventListener('click', () => show(index + 1));

    // glissement du doigt sur mobile
    let startX = 0;
    frame.addEventListener('touchstart', e => startX = e.touches[0].clientX, {passive: true});
    frame.addEventListener('touchend', e => {
        const move = e.changedTouches[0].clientX - startX;
        if (Math.abs(move) > 40) show(index + (move < 0 ? 1 : -1));
    }, {passive: true});
    show(0);
});

/* ===== À propos : introduction mise en avant, puis des cartes titrées ===== */
// titres des cartes, dans l'ordre d'affichage (le premier paragraphe reste l'introduction)
const ABOUT_TITLES = ['Ma formation', 'En entreprise', 'Après le BUT', 'À plus long terme', 'En dehors du code'];
(() => {
    const copy = document.querySelector('.about-copy');
    const [intro, ...others] = copy.querySelectorAll(':scope > p:not(.mini-label)');
    if (!intro) return;
    intro.classList.add('about-lead');
    if (others.length > 1) others.push(others.shift());   // le paragraphe sur le tennis passe à la fin
    const cards = document.createElement('div');
    cards.className = 'about-cards';
    others.forEach((paragraph, i) => {
        const card = document.createElement('article');
        card.className = 'about-card';
        const title = document.createElement('h3');
        title.textContent = ABOUT_TITLES[i] || 'Et aussi';
        card.append(title, paragraph);
        cards.appendChild(card);
    });
    intro.after(cards);
})();

/* ===== Cartes « À propos » : un clic les affiche en grand ===== */
const cardView = document.createElement('dialog');
cardView.className = 'card-view';
document.body.appendChild(cardView);
// la page derrière ne bouge pas tant que la carte est ouverte
cardView.addEventListener('wheel', event => {
    event.stopPropagation();
    // seule une carte trop haute pour l'écran peut défiler
    if (cardView.scrollHeight <= cardView.clientHeight) event.preventDefault();
}, {passive: false});
cardView.addEventListener('keydown', event => event.stopPropagation());
// un clic sur le bouton ou en dehors de la carte la ferme
cardView.addEventListener('click', event => {
    if (event.target === cardView || event.target.closest('.card-close')) cardView.close();
});

document.querySelectorAll('.about-card').forEach(card => {
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-haspopup', 'dialog');
    const open = () => {
        const box = document.createElement('div');
        box.className = 'card-box';
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'card-close';
        close.textContent = '✕';
        close.setAttribute('aria-label', 'Fermer');
        box.append(close, card.querySelector('h3').cloneNode(true), card.querySelector('p').cloneNode(true));
        cardView.replaceChildren(box);
        cardView.showModal();
    };
    card.addEventListener('click', open);
    card.addEventListener('keydown', event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        event.stopPropagation();
        open();
    });
});

/* ===== CV : aperçu dans une fenêtre ===== */
const CV = 'assets/cv-enzo-dequen.pdf';
const cvView = element('dialog', 'cv-view', document.body);
cvView.innerHTML = '<button type="button" class="card-close" aria-label="Fermer">✕</button><iframe title="Aperçu du CV d\'Enzo Dequen"></iframe>';
cvView.addEventListener('click', e => {
    if (e.target === cvView || e.target.closest('.card-close')) cvView.close();
});
cvView.addEventListener('wheel', e => e.stopPropagation());
cvView.addEventListener('keydown', e => e.stopPropagation());
document.querySelector('.cv-preview').addEventListener('click', () => {
    // sur mobile, un PDF s'affiche mal dans une fenêtre : on l'ouvre à part
    if (window.innerWidth <= 800) return window.open(CV, '_blank');
    cvView.querySelector('iframe').src = CV;
    cvView.showModal();
});


/* ===== Téléphone : un seul glissement joue toute l'animation d'accueil ===== */
if (!reduceMotion) {
    let touchX = 0, touchY = 0, taken = false;
    window.addEventListener('touchstart', e => {
        touchX = e.touches[0].clientX;
        touchY = e.touches[0].clientY;
        taken = gliding !== 0;   // animation en cours : ce geste est ignoré
    }, {passive: true});
    window.addEventListener('touchmove', e => {
        if (taken) return e.preventDefault();
        if (e.touches.length > 1 || busy || e.target.closest('.nav, dialog')) return;   // zoom, menu, fenêtre
        const dx = touchX - e.touches[0].clientX, dy = touchY - e.touches[0].clientY;
        if (Math.abs(dx) > Math.abs(dy)) return;
        const y = window.scrollY, second = about.offsetTop;
        const down = dy > 0 && y < second - 2;
        const up = dy < 0 && y > 2 && y <= second + 2;
        if (!down && !up) return;
        e.preventDefault();   // dès le début, sinon le navigateur prend la main
        if (dy && Math.abs(dy) > 8) {
            taken = true;
            glide(down ? second : 0);
        }
    }, {passive: false});
}
