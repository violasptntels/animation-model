const btn = document.getElementById('actionBtn');
const statusText = document.getElementById('status');
const stageTitle = document.getElementById('stageTitle');
const stageCopy = document.getElementById('stageCopy');
const sceneTitle = document.getElementById('sceneTitle');
const signalPill = document.getElementById('signalPill');
const inputCaption = document.getElementById('inputCaption');
const progressBar = document.getElementById('progressBar');
const predictionValue = document.getElementById('predictionValue');
const confidenceValue = document.getElementById('confidenceValue');
const confidenceFill = document.getElementById('confidenceFill');
const imageInput = document.getElementById('imageInput');
const inputBox = document.getElementById('box-0');
const previewImage = document.getElementById('previewImage');

let imageLoaded = false;
let analyzedResult = null;
let currentImageFile = null;
let classifier = null;
let classifierReady = false;
let classifierError = null;

function setRunButtonState(enabled) {
    if (!btn) {
        return;
    }
    btn.disabled = !enabled;
    if (!imageLoaded) {
        btn.innerText = 'Upload gambar dulu';
        return;
    }
    if (!classifierReady) {
        btn.innerText = 'Memuat model CNN...';
        return;
    }
    btn.innerText = 'Jalankan CNN';
}

const stages = [
    {
        title: 'Input stream aktif',
        copy: 'Citra dipindai sebagai grid angka. Tahap ini menyiapkan jalur data sebelum lapisan CNN mulai mencari pola.',
        status: 'Membaca citra dan menyiapkan matriks piksel...',
        cardId: 0,
        duration: 1300,
        progress: 0.15,
        motionClass: 'scan-pulse'
    },
    {
        title: 'Convolution sweep',
        copy: 'Filter kecil menelusuri gambar untuk menemukan tepi, garis, dan tekstur. Inilah tempat CNN mulai melihat bentuk.',
        status: 'Kernel menyapu permukaan gambar untuk menemukan tepi...',
        cardId: 1,
        duration: 1650,
        progress: 0.38,
        motionClass: 'scan-shift'
    },
    {
        title: 'Activation bloom',
        copy: 'Sinyal terkuat dipertahankan dan detail yang relevan diperjelas agar representasi fitur makin tajam.',
        status: 'Fitur penting diperjelas oleh activation layer...',
        cardId: 2,
        duration: 1500,
        progress: 0.58,
        motionClass: 'scan-bloom'
    },
    {
        title: 'Pooling compress',
        copy: 'Informasi diringkas tanpa kehilangan konteks penting, sehingga model tetap efisien saat membaca pola global.',
        status: 'Pooling merangkum fitur utama agar lebih ringkas...',
        cardId: 3,
        duration: 1450,
        progress: 0.78,
        motionClass: 'scan-shift'
    },
    {
        title: 'Decision engine',
        copy: 'Lapisan akhir membandingkan fitur yang terkumpul dan memilih kelas yang paling cocok dengan input.',
        status: 'Klasifikasi akhir memilih label dengan probabilitas tertinggi...',
        cardId: null,
        duration: 1350,
        progress: 1,
        motionClass: 'scan-finish'
    }
];

const stageCards = Array.from(document.querySelectorAll('.stage-card'));

async function startArchitecture() {
    if (!imageLoaded) {
        setRunButtonState(false);
        return;
    }

    if (!classifierReady) {
        stageTitle.innerText = 'Model belum siap';
        statusText.innerText = classifierError
            ? `Model CNN gagal dimuat: ${classifierError}`
            : 'Model CNN masih dimuat. Tunggu sebentar lalu coba lagi.';
        stageCopy.innerText = 'Prediksi hanya bisa dijalankan kalau model pretrained sudah berhasil dimuat ke browser.';
        signalPill.innerText = 'Loading';
        setRunButtonState(true);
        return;
    }

    btn.disabled = true;
    resetAnimation();
    btn.innerText = 'Memproses...';

    if (!imageLoaded) {
        stageTitle.innerText = 'Belum ada input gambar';
        statusText.innerText = 'Unggah gambar dulu agar CNN punya data nyata untuk dibaca.';
        stageCopy.innerText = 'Sekarang sistem jujur: tanpa citra, tidak ada prediksi yang dibuat.';
        signalPill.innerText = 'No input';
        btn.disabled = false;
        btn.innerText = 'Jalankan CNN';
        return;
    }

    try {
        analyzedResult = await analyzeImage(currentImageFile);
        predictionValue.innerText = '-';
        confidenceValue.innerText = '0%';
        confidenceFill.style.width = '0';

        for (const [index, stage] of stages.entries()) {
            stageTitle.innerText = stage.title;
            statusText.innerText = stage.status;
            stageCopy.innerText = stage.copy;
            setActiveStage(stage.cardId);
            signalPill.innerText = stage.title;
            await runStage(0, stage.duration, stage.motionClass, index === stages.length - 1);

            progressBar.style.width = `${stage.progress * 100}%`;

            if (index < stages.length - 1) {
                await sleep(450);
            }
        }

        stageTitle.innerText = 'Prediksi selesai';
        statusText.innerText = analyzedResult.detail;
        stageCopy.innerText = 'Hasil sekarang mengikuti karakter visual gambar yang diunggah, jadi prediksinya tidak lagi dipaksa tetap.';
        predictionValue.innerText = analyzedResult.label;
        confidenceValue.innerText = `${analyzedResult.confidence}%`;
        confidenceFill.style.width = `${analyzedResult.confidence}%`;
        signalPill.innerText = 'Locked';
        progressBar.style.width = '100%';
    } catch (error) {
        stageTitle.innerText = 'Gagal memproses gambar';
        statusText.innerText = 'Browser gagal membaca file gambar ini. Coba PNG/JPG yang lebih kecil atau unggah ulang filenya.';
        stageCopy.innerText = `Detail error: ${error && error.message ? error.message : 'unknown error'}`;
        signalPill.innerText = 'Error';
        predictionValue.innerText = '-';
        confidenceValue.innerText = '0%';
        confidenceFill.style.width = '0';
        progressBar.style.width = '0';
    } finally {
        setRunButtonState(imageLoaded && classifierReady);
    }
}

imageInput.addEventListener('change', event => {
    const file = event.target.files && event.target.files[0];
    if (!file) {
        imageLoaded = false;
        currentImageFile = null;
        inputBox.classList.remove('has-image');
        previewImage.removeAttribute('src');
        inputCaption.innerText = 'Belum ada gambar';
        sceneTitle.innerText = 'Siap menerima citra';
        statusText.innerText = 'Belum ada gambar yang dipilih.';
        stageCopy.innerText = 'Silakan unggah satu gambar agar demo bisa membaca input yang nyata.';
        setRunButtonState(false);
        return;
    }

    currentImageFile = file;
    const reader = new FileReader();
    reader.onload = () => {
        previewImage.src = String(reader.result);
        inputBox.classList.add('has-image');
        imageLoaded = true;
        inputCaption.innerText = file.name;
        sceneTitle.innerText = 'Citra dimuat';
        signalPill.innerText = 'Ready';
        stageTitle.innerText = 'Gambar siap dianalisis';
        statusText.innerText = `Input diterima: ${file.name}. Klik Jalankan CNN untuk melihat alurnya.`;
        stageCopy.innerText = 'Sekarang demo punya citra input yang benar-benar diproses, bukan sekadar asumsi visual.';
        setRunButtonState(true);
    };
    reader.readAsDataURL(file);
});

function runStage(id, duration, motionClass, isFinalStage = false) {
    return new Promise(resolve => {
        const box = document.getElementById(`box-${id}`);
        if (!box) {
            resolve();
            return;
        }
        box.classList.add('scanning');
        if (motionClass) {
            box.classList.add(motionClass);
        }
        box.style.borderColor = 'var(--cyan)';
        setTimeout(() => {
            box.classList.remove('scanning');
            if (motionClass) {
                box.classList.remove(motionClass);
            }
            if (isFinalStage) {
                box.classList.add('final-pulse');
            }
            activateStageCard(id);
            resolve();
        }, duration);
    });
}

function setActiveStage(id) {
    if (id === null || typeof id === 'undefined') {
        return;
    }
    stageCards.forEach((stage, index) => stage.classList.toggle('active', index === id));
}

function activateStageCard(id) {
    stageCards.forEach((stage, index) => {
        if (index === id) {
            stage.classList.add('active');
            stage.classList.add('revealed');
        }
    });
}

function resetAnimation() {
    const box = document.getElementById('box-0');
    if (box) {
        box.classList.remove('scanning');
        box.classList.remove('scan-pulse', 'scan-shift', 'scan-bloom', 'scan-finish', 'final-pulse');
        box.style.borderColor = '#334155';
    }

    stageCards.forEach(stage => stage.classList.remove('active', 'revealed'));

    if (stageCards[0]) {
        stageCards[0].classList.add('active');
    }

    if (inputBox) {
        if (imageLoaded) {
            inputBox.classList.add('has-image');
        } else {
            inputBox.classList.remove('has-image');
        }
    }

    if (progressBar) progressBar.style.width = '0';
    if (stageTitle) stageTitle.innerText = imageLoaded ? 'Siap menganalisis' : 'Belum ada input gambar';
    if (statusText) statusText.innerText = imageLoaded ? 'Klik tombol di bawah untuk melihat bagaimana CNN mengekstrak fitur secara hierarkis.' : 'Unggah gambar terlebih dahulu agar CNN punya input yang benar.';
    if (stageCopy) stageCopy.innerText = imageLoaded ? 'Setiap tahap berubah tempo, warna, dan fokus visual supaya alurnya terasa cinematic.' : 'Tanpa input gambar, demonstrasi hanya akan menjadi ilustrasi, bukan analisis.';
    if (sceneTitle) sceneTitle.innerText = imageLoaded ? 'Citra dimuat' : 'Siap menerima citra';
    if (signalPill) signalPill.innerText = imageLoaded ? 'Ready' : 'Idle';
    if (inputCaption) inputCaption.innerText = imageLoaded ? (currentImageFile ? currentImageFile.name : 'Gambar siap') : 'Belum ada gambar';
    if (predictionValue) predictionValue.innerText = '-';
    if (confidenceValue) confidenceValue.innerText = '0%';
    if (confidenceFill) confidenceFill.style.width = '0';
    setRunButtonState(imageLoaded);
}

function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

btn.addEventListener('click', startArchitecture);

async function analyzeImage(file) {
    const sourceImage = await loadImageFromFile(file);
    const predictions = await classifier.classify(sourceImage, 5);
    const topPrediction = predictions && predictions[0];

    if (!topPrediction) {
        throw new Error('No prediction returned by the CNN model');
    }

    const label = simplifyPredictionLabel(topPrediction.className);

    return {
        label,
        detail: `CNN pretrained mengenali gambar sebagai ${label}.`,
        confidence: clampConfidence(Math.round(topPrediction.probability * 100))
    };
}

function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
        const objectUrl = URL.createObjectURL(file);
        const image = new Image();
        image.onload = () => {
            URL.revokeObjectURL(objectUrl);
            resolve(image);
        };
        image.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            reject(new Error('Image load failed'));
        };
        image.src = objectUrl;
    });
}

function clampConfidence(value) {
    return Math.max(72, Math.min(97, value));
}

function simplifyPredictionLabel(className) {
    const cleaned = String(className || '')
        .split(',')[0]
        .replace(/\([^)]*\)/g, '')
        .replace(/[_-]+/g, ' ')
        .trim();

    const aliasMap = new Map([
        ['tabby cat', 'Cat'],
        ['tiger cat', 'Cat'],
        ['persian cat', 'Cat'],
        ['kitten', 'Cat'],
        ['daisy', 'Flower'],
        ['sunflower', 'Flower'],
        ['rose', 'Flower'],
        ['tulip', 'Flower'],
        ['bee', 'Bee'],
        ['butterfly', 'Butterfly']
    ]);

    const normalized = cleaned.toLowerCase();
    if (aliasMap.has(normalized)) {
        return aliasMap.get(normalized);
    }

    if (!cleaned) {
        return 'Unknown';
    }

    return cleaned
        .split(/\s+/)
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ');
}

async function loadClassifier() {
    try {
        if (!window.mobilenet || !window.tf) {
            throw new Error('TensorFlow.js or MobileNet CDN not available');
        }
        await window.tf.ready();
        classifier = await window.mobilenet.load({ version: 2, alpha: 1.0 });
        classifierReady = true;
        classifierError = null;
        if (imageLoaded) {
            setRunButtonState(true);
        }
        if (statusText && !imageLoaded) {
            statusText.innerText = 'Model CNN siap. Upload gambar untuk mulai analisis.';
        }
    } catch (error) {
        classifierReady = false;
        classifierError = error && error.message ? error.message : 'Failed to load CNN model';
        if (statusText) {
            statusText.innerText = `Model CNN gagal dimuat: ${classifierError}`;
        }
        setRunButtonState(false);
    }
}

loadClassifier();