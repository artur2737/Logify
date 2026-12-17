const clientId = 'f780b0c8'
const baseUrl = 'https://api.jamendo.com/v3.0'
const pageSize = 30
const searchInitialPageSize = 60
const genreList = [
  { tag: 'all', name: 'Усі' },
  { tag: 'rock', name: 'Рок' },
  { tag: 'hiphop', name: 'Хіп-хоп' },
  { tag: 'jazz', name: 'Джаз' },
  { tag: 'classical', name: 'Класична' },
  { tag: 'electronic', name: 'Електронна' }
]

let currentGenre = 'all'
let currentSection = 'home' // home, search, genre, favorites
let favourites = loadfavoritesFromLocalStorage() || []                       
let currentSearchQuery = ''
let currentOffset = 0
let isLoadingMore = false
let hasMoreTracks = false
let sourceTracks = []
let currentSongs = []
let playedSong = null
let playedSongIndex = -1

const navHomeBtn = document.querySelector('#nav-home')
const navSearchBtn = document.querySelector('#nav-search')
const heroBanner = document.querySelector('#heroBanner')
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
const volumeBtn = document.querySelector('#volumeBtn')
const likeBtn = document.querySelector('#likeBtn')
const toggleGenresBtn = document.querySelector('#toggleGenresBtn')
const showAllBtn = document.querySelector('#showAllBtn')
const navHome = document.querySelector('#nav-home')
const navSearch = document.querySelector('#nav-search')
const navGenres = document.querySelector('#nav-genres')
const navLiked = document.querySelector('#nav-liked')
const volumeSlider = document.querySelector('.volume-slider')
const volumeFill = document.querySelector('.volume-fill')
const playerFooter = document.querySelector('.player-footer')
const resultInfo = document.querySelector('#resultsInfo')
const progressBar = document.querySelector('.progress-bar-container')
const progressBarFill = document.querySelector('.progress-bar-fill')
const navlikedBtn = document.querySelector('#nav-liked')
const showMoreBtn = document.querySelector('#showMoreBtn')
const toggleGenresBtn = document.querySelector('#toggleGenresBtn')
const filterPanel = document.querySelector('#filterPanel')
const durationFilter = document.querySelector('#durationFilter')
const sortSelect = document.querySelector('#sortSelect')
const resetFiltersBtn = document.querySelector('#resetFiltersBtn')

let isRepeat = false
let isShuffle = false
let volumeBeforeMute = 0.8

async function fetchTracks(endpoint, params = '') {
  try {
    const separator = endpoint.includes('?') ? '&' : '?'
    const response = await fetch(`${baseUrl}${endpoint}${separator}client_id=${clientId}&format=json${params}`)
    const data = await response.json()
    return data.results || []
  } catch (error) {
    console.error('Помилка при отриманні треків:', error)
    return []
  }
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[ch]))
}

function formatTime(seconds) {
  if (!seconds || isNaN(seconds)) return '0:00'
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = Math.floor(seconds % 60)
  return `${minutes}:${remainingSeconds < 10 ? '0' : ''}${remainingSeconds}`
}

function setActiveNav(navId) {
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.toggle('is-active', item.id === navId)
  })
}

function setPageLayout(section) {
  const isSearchPage = section === 'search'
  heroBanner.hidden = isSearchPage
  genresRow.hidden = isSearchPage
  setActiveNav(isSearchPage ? 'nav-search' : 'nav-home')
}

function updateShowMoreButton() {
  showMoreBtn.hidden = !hasMoreTracks && !isLoadingMore
  showMoreBtn.disabled = isLoadingMore
  showMoreBtn.textContent = isLoadingMore ? 'Завантаження...' : 'Показати більше'
}

function updateFilterButtonState() {
  const hasActiveFilter = durationFilter.value !== 'all' || sortSelect.value !== 'default'
  toggleGenresBtn.classList.toggle('is-active', hasActiveFilter)
  toggleGenresBtn.setAttribute('aria-pressed', String(hasActiveFilter))
}

function getFilteredAndSortedTracks(tracks) {
  const durationMode = durationFilter.value
  const sortMode = sortSelect.value

  const filtered = tracks.filter(track => {
    const sec = Number(track.duration) || 0
    if (durationMode === 'short') return sec > 0 && sec < 180
    if (durationMode === 'medium') return sec >= 180 && sec <= 300
    if (durationMode === 'long') return sec > 300
    return true
  })

  if (sortMode === 'default') return filtered

  const sorted = [...filtered]
  sorted.sort((a, b) => {
    if (sortMode === 'title-asc') {
      return String(a.name || '').localeCompare(String(b.name || ''), 'uk')
    }
    if (sortMode === 'title-desc') {
      return String(b.name || '').localeCompare(String(a.name || ''), 'uk')
    }
    if (sortMode === 'artist-asc') {
      return String(a.artist_name || '').localeCompare(String(b.artist_name || ''), 'uk')
    }
    if (sortMode === 'duration-asc') {
      return (Number(a.duration) || 0) - (Number(b.duration) || 0)
    }
    if (sortMode === 'duration-desc') {
      return (Number(b.duration) || 0) - (Number(a.duration) || 0)
    }
    return 0
  })

  return sorted
}

function applyFiltersAndSort() {
  updateFilterButtonState()

  if (!sourceTracks.length) {
    currentSongs = []
    trackList.innerHTML = '<div class="loading">Не вдалося завантажити треки. Спробуйте пізніше.</div>'
    return
  }

  const processed = getFilteredAndSortedTracks(sourceTracks)
  if (!processed.length) {
    currentSongs = []
    trackList.innerHTML = '<div class="loading">За обраними фільтрами треків немає.</div>'
    return
  }

  renderTracks(processed)
}

function appendUniqueTracks(existing, incoming) {
  const seenIds = new Set(existing.map(track => String(track.id)))
  const merged = [...existing]
  for (const track of incoming) {
    const key = String(track.id)
    if (!seenIds.has(key)) {
      seenIds.add(key)
      merged.push(track)
    }
  }
  return merged
}

async function fetchSectionPage(section, offset, limit = pageSize, query = '', genreTag = 'all') {
  if (section === 'search') {
    if (query) {
      return await fetchTracks('/tracks/', `&search=${encodeURIComponent(query)}&limit=${limit}&offset=${offset}`)
    }
    return await fetchTracks('/tracks/', `&order=popularity_week&limit=${limit}&offset=${offset}`)
  }
  if (section === 'genre' && genreTag !== 'all') {
    let tracks = await fetchTracks('/tracks/', `&tags=${encodeURIComponent(genreTag)}&limit=${limit}&offset=${offset}`)
    if (tracks.length === 0 && offset === 0) {
      tracks = await fetchTracks('/tracks/', `&search=${encodeURIComponent(genreTag)}&limit=${limit}&offset=${offset}`)
    }
    return tracks
  }
  return await fetchTracks('/tracks/', `&order=popularity_total&limit=${limit}&offset=${offset}`)
}

async function loadBestTracks(append = false) {
  if (append && isLoadingMore) return
  currentSection = 'home'
  currentGenre = 'all'
  currentSearchQuery = ''
  setPageLayout('home')
  renderGenres()
  resultInfo.textContent = 'Топ музики'

  if (!append) {
    currentOffset = 0
    sourceTracks = []
    hasMoreTracks = false
    updateShowMoreButton()
    showLoading()
  } else {
    isLoadingMore = true
    updateShowMoreButton()
  }

  const tracks = await fetchSectionPage('home', currentOffset, pageSize)
  isLoadingMore = false

  if (!append) {
    sourceTracks = tracks
  } else {
    sourceTracks = appendUniqueTracks(sourceTracks, tracks)
  }

  currentOffset += tracks.length
  hasMoreTracks = tracks.length === pageSize
  updateShowMoreButton()
  applyFiltersAndSort()
}

async function openSearchPage(query = '', append = false) {
  if (append && isLoadingMore) return
  currentSection = 'search'
  currentSearchQuery = query
  setPageLayout('search')
  resultInfo.textContent = query ? `Пошук: ${query}` : 'Пошук треків'

  const requestLimit = append ? pageSize : searchInitialPageSize

  if (!append) {
    currentOffset = 0
    sourceTracks = []
    hasMoreTracks = false
    updateShowMoreButton()
    showLoading()
  } else {
    isLoadingMore = true
    updateShowMoreButton()
  }

  const tracks = await fetchSectionPage('search', currentOffset, requestLimit, query)
  isLoadingMore = false

  if (!append) {
    sourceTracks = tracks
  } else {
    sourceTracks = appendUniqueTracks(sourceTracks, tracks)
  }

  currentOffset += tracks.length
  hasMoreTracks = tracks.length === requestLimit
  updateShowMoreButton()
  applyFiltersAndSort()
}

async function loadTracksByGenre(tag, append = false) {
  if (append && isLoadingMore) return
  currentSection = 'genre'
  currentGenre = tag
  currentSearchQuery = ''
  setPageLayout('genre')
  const genreObject = genreList.find(g => g.tag === tag)
  const name = genreObject ? genreObject.name : tag.toUpperCase()
  resultInfo.textContent = `Жанр: ${name}`

  if (!append) {
    currentOffset = 0
    sourceTracks = []
    hasMoreTracks = false
    updateShowMoreButton()
    showLoading()
  } else {
    isLoadingMore = true
    updateShowMoreButton()
  }

  const tracks = await fetchSectionPage('genre', currentOffset, pageSize, '', tag)
  isLoadingMore = false

  if (!append) {
    sourceTracks = tracks
  } else {
    sourceTracks = appendUniqueTracks(sourceTracks, tracks)
  }

  currentOffset += tracks.length
  hasMoreTracks = tracks.length === pageSize
  updateShowMoreButton()
  applyFiltersAndSort()
}

function showLoading() {
  trackList.innerHTML = '<div class="loading">Завантаження...</div>'
}

function renderTracks(tracks) {
  currentSongs = tracks
  playedSongIndex = playedSong
    ? currentSongs.findIndex(item => String(item.id) === String(playedSong.id))
    : -1

  trackList.innerHTML = currentSongs.map((track, index) => {
    const isPlayingTrack = index === playedSongIndex
    const coverSrc = track.image || 'vinyl.png'
    return `
      <div class="track ${isPlayingTrack ? 'playing' : ''}" data-id="${escapeHtml(track.id)}" data-index="${index}">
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

function updatePlayandPause(isPlaying) {
  playBtn.querySelector('svg').innerHTML = isPlaying
    ? '<rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect>'
    : '<polygon points="6 4 20 12 6 20 6 4"></polygon>'
}

function playTrackById(index) {
  if (index < 0 || index >= currentSongs.length) return
  const track = currentSongs[index]
  if (!track.audio) return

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

function getRandomTrackIndex() {
  if (!currentSongs.length) return -1
  if (currentSongs.length === 1) return 0
  let randomIndex = Math.floor(Math.random() * currentSongs.length)
  if (randomIndex === playedSongIndex) {
    randomIndex = (randomIndex + 1) % currentSongs.length
  }
  return randomIndex
}

function highlightPlaying() {
  document.querySelectorAll('.track').forEach(el => {
    el.classList.toggle('playing', Number(el.getAttribute('data-index')) === playedSongIndex)
  })
}

playBtn.addEventListener('click', () => {
  if (!audioPlayer.getAttribute('src')) {
    if (currentSongs.length > 0) playTrackById(0)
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

prevBtn.addEventListener('click', () => {
  if (!currentSongs.length) return
  if (isShuffle) {
    playTrackById(getRandomTrackIndex())
    return
  }
  const prevIndex = playedSongIndex > 0 ? playedSongIndex - 1 : currentSongs.length - 1
  playTrackById(prevIndex)
})

nextBtn.addEventListener('click', () => {
  if (!currentSongs.length) return
  if (isShuffle) {
    playTrackById(getRandomTrackIndex())
    return
  }
  const nextIndex = playedSongIndex < currentSongs.length - 1 ? playedSongIndex + 1 : 0
  playTrackById(nextIndex)
})

shuffleBtn.addEventListener('click', () => {
  isShuffle = !isShuffle
  shuffleBtn.classList.toggle('active', isShuffle)
  shuffleBtn.setAttribute('aria-pressed', String(isShuffle))
})

repeatBtn.addEventListener('click', () => {
  isRepeat = !isRepeat
  audioPlayer.loop = isRepeat
  repeatBtn.classList.toggle('active', isRepeat)
  repeatBtn.setAttribute('aria-pressed', String(isRepeat))
})

audioPlayer.addEventListener('timeupdate', () => {
  if (!audioPlayer.duration) return
  const progressPercent = (audioPlayer.currentTime / audioPlayer.duration) * 100
  progressBarFill.style.width = `${progressPercent}%`
})

function setVolume(value) {
  const volume = Math.min(1, Math.max(0, value))
  audioPlayer.volume = volume
  audioPlayer.muted = volume === 0
  volumeFill.style.width = `${volume * 100}%`
  volumeSlider.setAttribute('aria-valuenow', Math.round(volume * 100))
  if (volume > 0) volumeBeforeMute = volume
}

function volumeFromPointer(event) {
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

progressBar.addEventListener('click', (event) => {
  if (!audioPlayer.duration) return
  const rect = progressBar.getBoundingClientRect()
  const clickX = event.clientX - rect.left
  audioPlayer.currentTime = (clickX / rect.width) * audioPlayer.duration
})

function renderGenres() {
  genresRow.innerHTML = genreList.map(g =>
    `<button class="genre-btn ${g.tag === currentGenre ? 'active' : ''}" data-tag="${g.tag}" type="button">${g.name}</button>`
  ).join('')

  genresRow.querySelectorAll('.genre-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const selectedTag = btn.dataset.tag
      currentGenre = selectedTag
      searchInput.value = ''
      renderGenres()
      if (selectedTag === 'all') loadBestTracks(false)
      else loadTracksByGenre(selectedTag, false)
    })
  })
}

navHomeBtn.addEventListener('click', () => {
  searchInput.value = ''
  loadBestTracks(false)
})

navSearchBtn.addEventListener('click', () => {
  const query = searchInput.value.trim()
  openSearchPage(query, false)
  searchInput.focus()
})

let searchTimer

searchInput.addEventListener('input', () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    const query = searchInput.value.trim()
    if (query) {
      openSearchPage(query, false)
    } else if (currentSection === 'search') {
      openSearchPage('', false)
    } else {
      loadBestTracks(false)
    }
  }, 400)
})

showMoreBtn.addEventListener('click', () => {
  if (currentSection === 'search') {
    openSearchPage(currentSearchQuery, true)
  } else if (currentSection === 'genre' && currentGenre !== 'all') {
    loadTracksByGenre(currentGenre, true)
  } else {
    loadBestTracks(true)
  }
})

toggleGenresBtn.addEventListener('click', () => {
  const willOpen = filterPanel.hidden
  filterPanel.hidden = !willOpen
  toggleGenresBtn.setAttribute('aria-expanded', String(willOpen))
})

durationFilter.addEventListener('change', applyFiltersAndSort)
sortSelect.addEventListener('change', applyFiltersAndSort)

resetFiltersBtn.addEventListener('click', () => {
  durationFilter.value = 'all'
  sortSelect.value = 'default'
  applyFiltersAndSort()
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


toggleGenresBtn.addEventListener('click', () => {
    genresRow.hidden = !genresRow.hidden
})


navGenres.addEventListener('click', () => {
    setActiveNav(navGenres)
    genresRow.hidden = false
    genresRow.scrollIntoView({behavior: 'smooth', block: 'nearest'})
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
renderGenreButtons()
genresRow.hidden = true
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
loadBestTracks(false)
