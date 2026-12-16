const clientId = 'f780b0c8'
const baseUrl = 'https://api.jamendo.com/v3.0'
const genreList = [
    {tag: 'all', name: 'Усі'},
    {tag: 'rock', name: 'Рок'},
    {tag: 'pop', name: 'Поп'},
    {tag: 'hiphop', name: 'Хіп-хоп'},
    {tag: 'jazz', name: 'Джаз'},
    {tag: 'classical', name: 'Класична'},
    {tag: 'electronic', name: 'Електронна'}
]
let currentGenre = 'all'
let currentSection = 'home' // home, search, genre, favorites
let favourites = []
let currentSongs = []                          
let playedSong = null
let playedSongIndex = -1
const trackList = document.querySelector('#tracksList')
const genresRow = document.querySelector('#genresRow')
const searchInput = document.querySelector('#searchInput')
const audioPlayer = document.querySelector('#audioPlayer')
const trackCover = document.querySelector('.track-cover')
const trackTitle = document.querySelector('.track-title')
const trackArtist = document.querySelector('.track-artist')
const shuffleBtn = document.querySelector('#shuffleBtn')
const prevBtn = document.querySelector('#prevBtn')
const playBtn = document.querySelector('#playBtn')
const nextBtn = document.querySelector('#nextBtn')
const repeatBtn = document.querySelector('#repeatBtn')
const queueBtn = document.querySelector('#queueBtn')    
const volumeBtn = document.querySelector('#volumeBtn')
const volumeSlider = document.querySelector('.volume-fill')
const likeBtn = document.querySelector('#likeBtn')
const resultsInfo = document.querySelector('#resultsInfo')
const toggleGenresBtn = document.querySelector('#toggleGenresBtn')
const showAllBtn = document.querySelector('#showAllBtn')
const navHome = document.querySelector('#nav-home')
const navSearch = document.querySelector('#nav-search')
const navGenres = document.querySelector('#nav-genres')
const navLiked = document.querySelector('#nav-liked')
const progressBar = document.querySelector('.progress-bar-container')
const progressBarFill = document.querySelector('.progress-bar-fill')
let isReapeat = false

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
    currentGenre = 'all'
    updateGenreButtons()
    resultsInfo.textContent = 'Топ музики'
    if (tracks.length == 0) {
        trackList.innerHTML = '<div class="loading">Не вдалося завантажити треки. Спробуйте пізніше.</div>'
    } else {
        renderTracks(tracks)
    }
    
}

async function searchTracks(query, limit = 30){
    showLoading()
    currentSection = 'search'
    resultsInfo.textContent = `Результати пошуку: ${query}`
    updateGenreButtons()
    const tracks = await fetchTracks('/tracks/', `&search=${encodeURIComponent(query)}&limit=${limit}`)
    if (tracks.length === 0) {
        trackList.innerHTML = '<div class="loading">Треки не знайдено.</div>'
    } else {
        renderTracks(tracks)
    }
}

async function loadTracksByGenre(tag, limit = 30){
    showLoading()
    currentSection = 'genre'
    currentGenre = tag
    updateGenreButtons()
    if (tag === 'all') {
        await loadBestTracks()
        return
    }
    const genreObject = genreList.find(g => g.tag === tag)
    const name = genreObject ? genreObject.name : tag.toUpperCase()
    resultsInfo.textContent = `Жанр: ${name}`
    let tracks = await fetchTracks('/tracks/', `&tags=${tag}&limit=${limit}`)
    if (tracks.length == 0) {
        tracks = await fetchTracks('/tracks/', `&search=${encodeURIComponent(tag)}&limit=${limit}`)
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
        const trackCover = track.image || "vinyl.png"
        return `
        <div class="track ${isPLaying ? 'playing' : ''}" data-id="${track.id}" data-index="${index}">
        <div class="track-number">${index + 1}</div>
        <div class="track-cover"><img src="${trackCover}" alt="${track.name}"></div>
        <div class="track-info-container">
        <div class="track-name">${track.name}</div>
        <div class="track-artist">${track.artist_name}</div>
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
    playBtn.innerHTML = isPLaying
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
    audioPlayer.play()
    trackCover.src = track.image || "vinyl.png"
    trackTitle.innerText = track.name
    trackArtist.innerText = track.artist_name
    updatePlayandPause(true)
}

playBtn.addEventListener("click", () => {
    if (!audioPlayer.src) {
        if (currentSongs.length > 0) playTrackById(0);
        return
    }
    if (audioPlayer.paused) {
        audioPlayer.play()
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
    isReapeat = !isReapeat
    playTrackById(playedSongIndex)
})

audioPlayer.addEventListener("timeupdate", () =>{
    if (!audioPlayer.duration) return 
    const progressPercent = (audioPlayer.currentTime / audioPlayer.duration) * 100
    progressBarFill.style.width = `${progressPercent}%`

})


volumeSlider.addEventListener("input", () =>{
    audioPlayer.volume = volumeSlider.value / 100;

})
progressBar.addEventListener("click", (event) => {
    if (!audioPlayer.duration) return
    const rect = progressBar.getBoundingClientRect()
    const clickX = event.clientX - rect.left
    audioPlayer.currentTime = (clickX / rect.width) * audioPlayer.duration
})

function renderGenreButtons() {
    genresRow.innerHTML = genreList.map(genre => `
        <button type="button" class="genre-chip ${genre.tag === currentGenre ? 'is-active' : ''}"
            data-genre="${genre.tag}" aria-pressed="${genre.tag === currentGenre}">
            ${genre.name}
        </button>
    `).join('')

    genresRow.querySelectorAll('.genre-chip').forEach(button => {
        button.addEventListener('click', () => {
            const tag = button.dataset.genre
            loadTracksByGenre(tag)
        })
    })
}

function updateGenreButtons() {
    genresRow.querySelectorAll('.genre-chip').forEach(button => {
        const isActive = button.dataset.genre === currentGenre
        button.classList.toggle('is-active', isActive)
        button.setAttribute('aria-pressed', String(isActive))
    })
}

function setActiveNav(activeButton) {
    document.querySelectorAll('.nav-item').forEach(button => {
        button.classList.toggle('is-active', button === activeButton)
        if (button === activeButton) {
            button.setAttribute('aria-current', 'page')
        } else {
            button.removeAttribute('aria-current')
        }
    })
}

let searchTimer
searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer)
    const query = searchInput.value.trim()
    searchTimer = setTimeout(() => {
        if (query) {
            setActiveNav(navSearch)
            searchTracks(query)
        } else if (currentSection !== 'home') {
            loadBestTracks()
            setActiveNav(navHome)
        }
    }, 400)
})

searchInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') {
        clearTimeout(searchTimer)
        const query = searchInput.value.trim()
        if (query) {
            setActiveNav(navSearch)
            searchTracks(query)
        }
    }
})

toggleGenresBtn.addEventListener('click', () => {
    genresRow.hidden = !genresRow.hidden
})

navHome.addEventListener('click', () => {
    setActiveNav(navHome)
    searchInput.value = ''
    loadBestTracks()
})

navSearch.addEventListener('click', () => {
    setActiveNav(navSearch)
    searchInput.focus()
})

navGenres.addEventListener('click', () => {
    setActiveNav(navGenres)
    genresRow.hidden = false
    genresRow.scrollIntoView({behavior: 'smooth', block: 'nearest'})
})

navLiked.addEventListener('click', () => {
    setActiveNav(navLiked)
})

showAllBtn.addEventListener('click', () => {
    if (currentSection === 'genre' && currentGenre !== 'all') {
        loadTracksByGenre(currentGenre, 100)
    } else if (currentSection === 'search' && searchInput.value.trim()) {
        searchTracks(searchInput.value.trim(), 100)
    } else {
        loadBestTracks(100)
    }
})

audioPlayer.addEventListener('ended', () => {
    if (isReapeat) {
        audioPlayer.currentTime = 0
        audioPlayer.play()
    } else {
        nextBtn.click()
    }
})

renderGenreButtons()
genresRow.hidden = true
loadBestTracks()