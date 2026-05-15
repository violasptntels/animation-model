const btn = document.getElementById('actionBtn');
const statusText = document.getElementById('status');

async function startArchitecture() {
    btn.disabled = true;
    resetAnimation();

    // 1. Scanning Input
    statusText.innerText = "Mendeteksi Input Gambar Pemandangan...";
    await runStage(0, 1500);

    // 2. To Layer 1
    fillPath(0);
    await sleep(1000);
    statusText.innerText = "Layer 1: Ekstraksi Fitur Rendah (Mendeteksi Garis & Lereng)...";
    showPattern('.edges');
    await runStage(1, 2000);

    // 3. To Layer 2
    fillPath(1);
    await sleep(1000);
    statusText.innerText = "Layer 2: Ekstraksi Fitur Menengah (Mengenali Bentuk Segitiga)...";
    showPattern('.shapes');
    await runStage(2, 2000);

    // 4. To Output
    fillPath(2);
    await sleep(1000);
    statusText.innerText = "Final Layer: Klasifikasi Objek berdasarkan Hirarki Fitur...";
    showPattern('.tag', true);
    await runStage(3, 1500);

    statusText.innerText = "Analisis Selesai: Objek 98% teridentifikasi sebagai Mountain.";
    btn.disabled = false;
    btn.innerText = "Ulangi Analisis";
}

function runStage(id, duration) {
    return new Promise(resolve => {
        const box = document.getElementById(`box-${id}`);
        box.classList.add('scanning');
        box.style.borderColor = "var(--cyan)";
        setTimeout(() => {
            box.classList.remove('scanning');
            resolve();
        }, duration);
    });
}

function fillPath(id) {
    document.getElementById(`path-${id}`).classList.add('filled');
}

function showPattern(selector, isFlex = false) {
    const el = document.querySelector(selector);
    if(isFlex) el.style.display = 'block';
    else el.style.opacity = '1';
}

function resetAnimation() {
    for(let i=0; i<4; i++) {
        const box = document.getElementById(`box-${i}`);
        box.classList.remove('scanning');
        box.style.borderColor = "#334155";
        if(i < 3) document.getElementById(`path-${i}`).classList.remove('filled');
    }
    document.querySelector('.edges').style.opacity = '0';
    document.querySelector('.shapes').style.opacity = '0';
    document.querySelector('.tag').style.display = 'none';
}

function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

btn.addEventListener('click', startArchitecture);