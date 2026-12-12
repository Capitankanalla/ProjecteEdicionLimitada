// js/main.js

document.addEventListener('DOMContentLoaded', () => {
  // Configuración de idioma por defecto para el MVP
  const userLang = 'es';
  initApp(userLang);
});

/**
 * Orquestrador principal de la SPA.
 * Se encarga de realizar las peticiones asíncronas para alimentar la interfaz.
 */
async function initApp(lang) {
  try {
    // 1. Petición asíncrona para obtener los TEXTOS del diccionario (Evita textos duros)
    const langResponse = await fetch('./js/json/lang.json');
    const translations = await langResponse.json();
    const texts = translations[lang];

    // 2. Petición asíncrona para obtener el MAPA DE FOTOS del JSON (Simula la API S3/R2)
    const photosResponse = await fetch('./js/json/photos.json');
    const photosMockArray = await photosResponse.json();

    // 3. Hidratación/Inyección de textos en los nodos semánticos del HTML
    document.getElementById('webTitle').textContent = texts.title;
    document.getElementById('heroImg').setAttribute('alt', texts.heroAlt);
    document.getElementById('uploadBtn').textContent = texts.uploadBtn;
    document.getElementById('uploadStatusMsg').textContent = texts.uploadStatusMsgReady;
    //document.getElementById('mainFooter').textContent = texts.footerText;
    const footer = document.getElementById('mainFooter');

    const footerImg = document.createElement('img');
    footerImg.src = './data/Moltes_gracies.webp';
    footerImg.alt = 'Muchas gracias por acompañarnos y hacer que este día sea tan especial';
    footerImg.className = 'footer-banner';

    footer.appendChild(footerImg);

    const footerText = document.createElement('p');
    footerText.textContent = texts.footerText;
    footer.appendChild(footerText);

    // 4. Hidratación dinámica del carrusel y del visor de fotografías
    hydrateGallery(photosMockArray, texts);

    // 5. Activación de la simulación del flujo de subida para el test con el usuario
    setupUpload(texts.uploadStatusMsgUploading, texts.uploadStatusMsgSuccess);

  } catch (error) {
    console.error("Error crític inicialitzant l'aplicació:", error);
  }
}

/**
 * Configura el carrusel automático y el visor modal de fotografías.
 */
function hydrateGallery(photos, texts) {
  const carousel = document.getElementById('photoCarousel');
  const carouselImage = document.getElementById('carouselImage');
  const carouselPhotoButton = document.getElementById('carouselPhotoButton');
  const carouselPosition = document.getElementById('carouselPosition');
  const toggleCarouselButton = document.getElementById('toggleCarouselButton');
  const photoDialog = document.getElementById('photoDialog');
  const dialogImage = document.getElementById('dialogImage');
  const downloadPhotoButton = document.getElementById('downloadPhotoButton');

  // Priority per establir imatges concretes sempre a la maeixa posició i la resta aleatoriament.
  photos = [
    ...photos
      .filter(photo => Number.isInteger(photo.priority))
      .sort((a, b) => a.priority - b.priority),

    ...photos
      .filter(photo => !Number.isInteger(photo.priority))
      .sort(() => Math.random() - 0.5)
  ];

  if (!carousel || !carouselImage || !carouselPhotoButton || !photoDialog) return;
  if (photos.length === 0) {
    carousel.hidden = true;
    return;
  }

  carousel.setAttribute('aria-label', texts.carouselLabel);
  photoDialog.setAttribute('aria-label', texts.photoDialogLabel);
  carouselPhotoButton.setAttribute('aria-label', texts.openPhotoText);
  document.getElementById('previousPhotoButton').setAttribute('aria-label', texts.previousPhotoText);
  document.getElementById('nextPhotoButton').setAttribute('aria-label', texts.nextPhotoText);
  document.getElementById('dialogPreviousPhotoButton').setAttribute('aria-label', texts.previousPhotoText);
  document.getElementById('dialogNextPhotoButton').setAttribute('aria-label', texts.nextPhotoText);
  document.getElementById('closePhotoDialog').setAttribute('aria-label', texts.closePhotoText);
  downloadPhotoButton.textContent = `📥 ${texts.downloadText}`;

  let currentIndex = 0;
  let isPlaying = false; //!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let autoplayTimer;

  const renderPhoto = () => {
    const photo = photos[currentIndex];
    const alt = texts.photoAlt
      .replace('{number}', String(currentIndex + 1))
      .replace('{total}', String(photos.length));

    carouselImage.src = photo.url;
    carouselImage.alt = alt;
    carouselPhotoButton.setAttribute('aria-label', `${texts.openPhotoText}: ${alt}`);
    carouselPosition.textContent = `${currentIndex + 1} / ${photos.length}`;

    dialogImage.src = photo.url;
    dialogImage.alt = alt;
    downloadPhotoButton.href = photo.url;
    downloadPhotoButton.download = `edicion-limitada-${photo.id}.webp`;
  };

  // Controls per passar les imatges.
  const updatePlaybackControl = () => {
    toggleCarouselButton.textContent = isPlaying ? 'Ⅱ' : '▶';
    toggleCarouselButton.setAttribute(
      'aria-label',
      isPlaying ? texts.pauseCarouselText : texts.playCarouselText
    );
    toggleCarouselButton.title = isPlaying ? texts.pauseCarouselText : texts.playCarouselText;
  };

  const stopAutoplay = () => {
    window.clearInterval(autoplayTimer);
    autoplayTimer = undefined;
  };

  const startAutoplay = () => {
    stopAutoplay();
    if (isPlaying && !document.hidden && photos.length > 1) {
      autoplayTimer = window.setInterval(() => {
        currentIndex = (currentIndex + 1) % photos.length;
        if (currentIndex === 0) {
          pauseCarousel();
        }
        renderPhoto();
      }, 2500);
    }
  };

  const pauseCarousel = () => {
    isPlaying = false;
    stopAutoplay();
    updatePlaybackControl();
  };

  const showPhoto = index => {
    currentIndex = (index + photos.length) % photos.length;
    renderPhoto();
  };

  const navigate = direction => {
    pauseCarousel();
    showPhoto(currentIndex + direction);
  };

  renderPhoto();
  updatePlaybackControl();
  startAutoplay();

  document.getElementById('previousPhotoButton').addEventListener('click', () => navigate(-1));
  document.getElementById('nextPhotoButton').addEventListener('click', () => navigate(1));
  document.getElementById('dialogPreviousPhotoButton').addEventListener('click', () => showPhoto(currentIndex - 1));
  document.getElementById('dialogNextPhotoButton').addEventListener('click', () => showPhoto(currentIndex + 1));

  toggleCarouselButton.addEventListener('click', () => {
    isPlaying = !isPlaying;
    updatePlaybackControl();
    startAutoplay();
  });

  carouselPhotoButton.addEventListener('click', () => {
    pauseCarousel();
    photoDialog.showModal();
  });

  document.getElementById('closePhotoDialog').addEventListener('click', () => photoDialog.close());
  photoDialog.addEventListener('click', event => {
    if (event.target === photoDialog) photoDialog.close();
  });

  document.addEventListener('visibilitychange', startAutoplay);
}

/**
 * Captura la interacción sobre el botón de control y simula los estados
 * de red (loading y success) para la fase de validación UX.
 */

function setupUpload(msgUploading, msgSuccess) {
  const uploadBtn = document.getElementById('uploadBtn');
  const statusMsg = document.getElementById('uploadStatusMsg');

  if (!uploadBtn || !statusMsg) return;

  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/jpeg,image/png,image/webp';
  input.multiple = true;
  input.hidden = true;
  document.body.appendChild(input);

  uploadBtn.addEventListener('click', () => input.click());

  input.addEventListener('change', async () => {
    const files = Array.from(input.files);
    if (!files.length) return;

    uploadBtn.disabled = true;
    statusMsg.textContent = msgUploading;

    try {
      let uploadedCount = 0;
      statusMsg.innerHTML = '';
      for (const file of files) {
        const img = new Image();
        const url = URL.createObjectURL(file);

        img.src = url;
        await img.decode();

        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        canvas.getContext('2d').drawImage(img, 0, 0);

        const webp = await new Promise(resolve =>
          canvas.toBlob(resolve, 'image/webp', 0.65)
        );

        if (!webp) throw new Error('Error convertint la imatge.');

        // const previewUrl = URL.createObjectURL(webp);

        // statusMsg.append(
        //   Object.assign(document.createElement('p'), {
        //     textContent: `${msgSuccess} | Original: ${(file.size / 1024).toFixed(1)} KB | WebP: ${(webp.size / 1024).toFixed(1)} KB`
        //   }),
        //   Object.assign(document.createElement('img'), {
        //     src: previewUrl,
        //     alt: 'Previsualització WebP',
        //     style: 'max-width:100%;max-height:300px;display:block;margin:12px auto'
        //   })
        // );
        statusMsg.textContent = `${msgSuccess} ${file.name}`;

        statusMsg.convertedImage = webp;

        URL.revokeObjectURL(url);
      }
    }
    catch (error) {
      statusMsg.textContent = error.message || 'Error processant la imatge.';
    } finally {
      uploadBtn.disabled = false;
      input.value = '';
    }
  });
}

/*==========================================================================
   EFECTE: ESTEL FUGAÇ RETROWAVE (CSS PURE)
   ==========================================================================*/
const starCount = 6;

const originalStar = document.querySelector('.shooting-star');

const starPositions = [
  { x: 12, y: 0.08 },
  { x: 75, y: 0.15 },
  { x: 28, y: 0.30 },
  { x: 88, y: 0.42 },
  { x: 8, y: 0.55 },
  { x: 55, y: 0.68 },
  { x: 20, y: 0.82 },
  { x: 80, y: 0.94 }
];

const pageHeight = document.documentElement.scrollHeight;

for (let i = 0; i < starCount; i++) {
  const star = i === 0
    ? originalStar
    : originalStar.cloneNode(true);

  if (i > 0) {
    document.body.appendChild(star);
  } else {
    document.body.appendChild(originalStar);
  }

  star.style.position = 'absolute';
  star.style.left = `${starPositions[i].x}%`;
  star.style.top = `${pageHeight * starPositions[i].y}px`;

  star.style.animationDelay = `${i * 2.3}s`;
}