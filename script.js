const clientId = 'f780b0c8'
const baseUrl = 'https://api.jamendo.com/v3.0'
const genreList = [{tag: 'all', name: 'Усі'}, {tag: 'rock', name: 'Рок'}, {tag: 'pop', name: 'Хіп-хоп'}, {tag: 'jazz', name: 'Джаз'}, {tag: 'classical', name: 'Класична'}, {tag: 'electronic', name: 'Електронна'}]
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
const volumeSlider = document.querySelector('.volume-slider')
const likeBtn = document.querySelector('#likeBtn')
const resultInfo = document.querySelector('#resultInfo')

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
    if (tracks.length == 0) {
        trackList.innerHTML = '<div class="loading">Не вдалося завантажити треки. Спробуйте пізніше.</div>'
    } else {
        renderTracks(tracks)
    }
    
}

async function searchTracks(query){
    showLoading()
    currentSection = 'search'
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
loadBestTracks()