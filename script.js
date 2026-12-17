const clientId = 'f780b0c8'
const baseUrl = 'https://api.jamendo.com/v3.0'
const genreList = [{tag: 'all', name: 'Усі'}, {tag: 'rock', name: 'Рок'}, {tag: 'hiphop', name: 'Хіп-хоп'}, {tag: 'jazz', name: 'Джаз'}, {tag: 'classical', name: 'Класична'}, {tag: 'electronic', name: 'Електронна'}]
let currentGenre = 'all'
let currentSection = 'home' // home, search, genre, favorites
let favourites = loadfavoritesFromLocalStorage() || []
let currentSongs = []                          
let playedSong = null
let playedSongIndex = -1
const trackList = document.querySelector('#tracksList')
const genresRow = document.querySelector('#genresRow')
const searchInput = document.querySelector('#searchInput')
const audioPlayer = document.querySelector('#audioPlayer')
const trackCover = document.querySelector('.player-footer .track-cover')
const trackTitle = document.querySelector('.track-title')
const trackArtist = document.querySelector('.track-artist')
const shuffleBtn = document.querySelector('#shuffleBtn')
const prevBtn = document.querySelector('#prevBtn')
const playBtn = document.querySelector('#playBtn')
const nextBtn = document.querySelector('#nextBtn')
const repeatBtn = document.querySelector('#repeatBtn')
const queueBtn = document.querySelector('#queueBtn')    
const volumeBtn = document.querySelector('#volumeBtn')
const volumeSlider = document.querySelector('.volume-slider')
const volumeFill = document.querySelector('.volume-fill')
const playerFooter = document.querySelector('.player-footer')
const likeBtn = document.querySelector('#likeBtn')
const resultInfo = document.querySelector('#resultsInfo')
const progressBar = document.querySelector('.progress-bar-container')
const progressBarFill = document.querySelector('.progress-bar-fill')
const navlikedBtn = document.querySelector('#nav-liked')
let isRepeat = false
let volumeBeforeMute = 0.8

async function fetchTracks(endpoint, params = ''){
    try {
        const separator = endpoint.includes('?')? '&' : '?'
        const response = await fetch(`${baseUrl}${endpoint}${separator}client_id=${clientId}&format=json${params}`)   
        const data = await response.json()
        return data.results || []                                                                                   
    }
    catch (error) {
        console.error('Помилка при отриманні треків:', error)
        return []
    } 
}
function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]))
}
// Function to transfer seconds to minutes and seconds
function formatTime(seconds) {
    if (!seconds || isNaN(seconds)) return '0:00'
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = Math.floor(seconds % 60)
    return `${minutes}:${remainingSeconds < 10 ? '0' : ''}${remainingSeconds}`
}

async function loadBestTracks(limit = 30){
    showLoading()
    const tracks = await fetchTracks('/tracks/', `&order=popularity_total&limit=${limit}`)
    currentSection = 'home'
    resultInfo.innerHTML = 'Топ музики'
    if (tracks.length == 0) {
        trackList.innerHTML = '<div class="loading">Не вдалося завантажити треки. Спробуйте пізніше.</div>'
    } else {
        renderTracks(tracks)
    }
    
}

async function searchTracks(query){
    showLoading()
    currentSection = 'search'
    resultInfo.innerHTML = `Пошук: ${escapeHtml(query)}`
    const tracks = await fetchTracks('/tracks/', `&search=${encodeURIComponent(query)}&limit=30`)
    if (tracks.length === 0) {
        trackList.innerHTML = '<div class="loading">Треки не знайдено.</div>'
    } else {
        renderTracks(tracks)
    }
}

async function loadTracksByGenre(tag){
    showLoading()
    currentSection = 'genre'
    const genreObject = genreList.find(g => g.tag === tag)
    const name = genreObject ? genreObject.name : tag.toUpperCase()
    resultInfo.innerHTML = `Жанр: ${name}`
    let tracks = await fetchTracks('/tracks/', `&tags=${tag}&limit=30`)
    if (tracks.length == 0) {
        tracks = await fetchTracks('/tracks/', `&search=${encodeURIComponent(tag)}&limit=30`)
    }
    if (tracks.length == 0) {
        trackList.innerHTML = '<div class="loading">Треки не знайдено.</div>'
    } else {
        renderTracks(tracks)
    }
}
// Function to display loading proccess
function showLoading() {
    trackList.innerHTML = '<div class="loading">Завантаження...</div>'
}

async function renderTracks(tracks){
    currentSongs = tracks
    trackList.innerHTML = currentSongs.map((track, index) => {
        const isPLaying = playedSong && String(playedSong.id) === String(track.id)
        const coverSrc = track.image || "vinyl.png"
        return `
        <div class="track ${isPLaying ? 'playing' : ''}" data-id="${track.id}" data-index="${index}">
        <div class="track-number">${index + 1}</div>
        <div class="track-cover"><img src="${escapeHtml(coverSrc)}" alt="${escapeHtml(track.name)}"></div>
        <div class="track-info-container">
        <div class="track-name">${escapeHtml(track.name)}</div>
        <div class="track-artist">${escapeHtml(track.artist_name)}</div>
        </div>
        <div class="track-duration">${formatTime(track.duration)}</div>
        </div>
        `
    }).join('')
    document.querySelectorAll('.track').forEach(trackElement => {
        trackElement.addEventListener('click', () => {
            const index = Number(trackElement.getAttribute('data-index'))
            playTrackById(index)
        })
    })
}
function updatePlayandPause(isPLaying){
    playBtn.querySelector('svg').innerHTML = isPLaying
        ? '<rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect>'
        : '<polygon points="6 4 20 12 6 20 6 4"></polygon>';
}
function playTrackById(index){
    if (
        index < 0 || index >= currentSongs.length 
    ) return ;
    const track = currentSongs[index];
    if (
        !track.audio
    ) return ;
    playedSongIndex = index
    playedSong = track
    audioPlayer.src = track.audio
    audioPlayer.play().catch(error => {
        console.error('Не вдалося відтворити трек:', error)
        updatePlayandPause(false)
    })
    trackCover.style.backgroundImage = `url("${track.image || 'vinyl.png'}")`
    trackCover.style.backgroundSize = 'cover'
    trackCover.style.backgroundPosition = 'center'
    trackTitle.innerText = track.name
    trackArtist.innerText = track.artist_name
    playerFooter.hidden = false
    updatePlayandPause(true)
    highlightPlaying()
    playerFooterClickHandler(track)
}
function highlightPlaying(){
    document.querySelectorAll('.track').forEach(el => {
        el.classList.toggle('playing', Number(el.getAttribute('data-index')) === playedSongIndex)
    })
}

playBtn.addEventListener("click", () => {
    if (!audioPlayer.getAttribute('src')) {
        if (currentSongs.length > 0) playTrackById(0);
        return
    }
    if (audioPlayer.paused) {
        audioPlayer.play().catch(error => console.error('Не вдалося відтворити трек:', error))
        updatePlayandPause(true)
    } else {
        audioPlayer.pause()
        updatePlayandPause(false)
    }
})

prevBtn.addEventListener("click", () =>{
    if (!currentSongs.length) return
    const prevIndex = playedSongIndex > 0? playedSongIndex - 1 : currentSongs.length - 1
    playTrackById(prevIndex)
}) 

nextBtn.addEventListener("click", () =>{
    if (!currentSongs.length) return
    const nextIndex = playedSongIndex < currentSongs.length - 1? playedSongIndex + 1 : 0
    playTrackById(nextIndex)
}) 

shuffleBtn.addEventListener("click", () =>{
    if (!currentSongs.length) return
    const randomIndex = Math.floor(Math.random()* currentSongs.length)
    playTrackById(randomIndex)
})

repeatBtn.addEventListener("click", () =>{
    isRepeat = !isRepeat
    audioPlayer.loop = isRepeat
    repeatBtn.classList.toggle('active', isRepeat)
})

audioPlayer.addEventListener("timeupdate", () =>{
    if (!audioPlayer.duration) return 
    const progressPercent = (audioPlayer.currentTime / audioPlayer.duration) * 100
    progressBarFill.style.width = `${progressPercent}%`

})


function setVolume(value){
    const volume = Math.min(1, Math.max(0, value))
    audioPlayer.volume = volume
    audioPlayer.muted = volume === 0
    volumeFill.style.width = `${volume * 100}%`
    volumeSlider.setAttribute('aria-valuenow', Math.round(volume * 100))
    if (volume > 0) volumeBeforeMute = volume
}
function volumeFromPointer(event){
    const rect = volumeSlider.getBoundingClientRect()
    setVolume((event.clientX - rect.left) / rect.width)
}
volumeSlider.addEventListener('pointerdown', (event) => {
    volumeSlider.setPointerCapture(event.pointerId)
    volumeFromPointer(event)
})
volumeSlider.addEventListener('pointermove', (event) => {
    if (volumeSlider.hasPointerCapture(event.pointerId)) volumeFromPointer(event)
})
volumeSlider.addEventListener('keydown', (event) => {
    const step = 0.05
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') setVolume(audioPlayer.volume + step)
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') setVolume(audioPlayer.volume - step)
    else return
    event.preventDefault()
})
volumeBtn.addEventListener('click', () => {
    setVolume(audioPlayer.volume === 0 ? volumeBeforeMute : 0)
})
audioPlayer.addEventListener('ended', () => {
    if (!isRepeat) nextBtn.click()
})
progressBar.addEventListener("click", (event) => {
    if (!audioPlayer.duration) return
    const rect = progressBar.getBoundingClientRect()
    const clickX = event.clientX - rect.left
    audioPlayer.currentTime = (clickX / rect.width) * audioPlayer.duration
})

function renderGenres(){
    genresRow.innerHTML = genreList.map(g =>
        `<button class="genre-btn ${g.tag === currentGenre ? 'active' : ''}" data-tag="${g.tag}">${g.name}</button>`
    ).join('')
    genresRow.querySelectorAll('.genre-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            currentGenre = btn.dataset.tag
            searchInput.value = ''
            renderGenres()
            if (currentGenre === 'all') loadBestTracks()
            else loadTracksByGenre(currentGenre)
        })
    })
}

let searchTimer

searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer)
    searchTimer = setTimeout(() => {
        const query = searchInput.value.trim()
        if (query) searchTracks(query)
        else loadBestTracks()
    }, 400)
})
document.querySelector('#showAllBtn').addEventListener('click', () => loadBestTracks(100))

function loadfavoritesFromLocalStorage(){
    const saved = localStorage.getItem('favourites')
    return saved ? JSON.parse(saved) : []
}

function saveFavoritesToLocalStorage(){
    localStorage.setItem('favourites', JSON.stringify(favourites))
}

function isSongInFavorites(trackId){
    return favourites.some(fav => String(fav.id) === String(trackId))
}

function playerFooterClickHandler(track=playedSong){
    if(!likeBtn || !track) return
    if (isSongInFavorites(track.id)) {
        likeBtn.classList.add('liked')
    } else {
        likeBtn.classList.remove('liked')
    }
}

function toggleFavorite(track=playedSong){
    if(!track) return
    const index = favourites.findIndex(fav => String(fav.id) === String(track.id))
    if (index !== -1) {
        favourites.splice(index, 1)
    } else {
        favourites.push(track)
    }
    saveFavoritesToLocalStorage()
    playerFooterClickHandler(track)
    if (currentSection === 'favorites') showFavorites()
}

function showFavorites(){
    currentSection = 'favorites'
    resultInfo.innerHTML = 'Улюблені треки'
    if (favourites.length === 0) {
        trackList.innerHTML = '<div class="loading">У вас немає улюблених треків.</div>'
    } else {
        renderTracks(favourites)
    }
}

likeBtn.addEventListener('click', () => toggleFavorite())

navlikedBtn.addEventListener('click', () => showFavorites())

document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(btn => {
      const isCurrent = btn === item;
      btn.classList.toggle('is-active', isCurrent);
      if (isCurrent) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    if (item.id === 'nav-home') {
      currentGenre = 'all';
      searchInput.value = '';
      renderGenres();
      loadBestTracks();
    } else if (item.id === 'nav-search') {
      searchInput.focus();
    } else if (item.id === 'nav-genres') {
      genresRow.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else if (item.id === 'nav-liked') {
      showFavorites();
    }
  });
});

playerFooterClickHandler()
setVolume(0.8)
renderGenres()
loadBestTracks()