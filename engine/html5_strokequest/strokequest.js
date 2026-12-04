/* Stroke Quest 字詞解謎 by gsyan 顏國雄（原頁 https://gsyan888.blogspot.com/p/stroke-quest.html 的程式，原樣保留） */

var audioConf = {
   src: 'https://gsyan888.github.io/html5_fun/assets/sound-combined.mp3',
   segments: {
        "開始": {
            "offset": 0.0,
            "duration": 1.724
        },
        "答對": {
            "offset": 2.724,
            "duration": 1.019
        },
        "完成": {
            "offset": 4.743,
            "duration": 1.451
        },
        "答錯": {
            "offset": 7.194,
            "duration": 0.392
        },
        "嘀答": {
            "offset": 8.586,
            "duration": 0.431
        }		
    }
}
  /* ===== 音效播放工具 ===== */

  // 筆畫名稱為多段合成在一個音檔
  // 音檔路徑用全域變數 audioSrc
  // 分段起迄設定用全域變數 audioSegment
  var soundCombined = null;
  
  var AudioPlayerAudioContext = null;

  /**
   * Create Audio / AudioContext for AudioPlayer initial
   * @param {string} audioSrc
   * @param {boolean} forceHTML5Audio
   * @return {object}
   */
  async function AudioPlayerInit(audioSrc, forceHTML5Audio) {
    var audioElement = {};
    audioElement.audioContext = null;
    audioElement['audioBuffer'] = null;
    audioElement['source'] = null;
    audioElement['paused'] = false;

    function createHTML5Audio() {
	  audioElement = new Audio(audioSrc);
	  audioElement['endTime'] = 0; //cutom define variable
	  audioElement.startCheck = null; //cutom define variable
	  //audioElement.addEventListener('seeked', function() {
	  audioElement.addEventListener('loadeddata', function() {		
		audioElement.startCheck = true;
	  });
	  audioElement.addEventListener("timeupdate", () => {  
	    if(typeof(audioElement.startCheck) != 'boolean') {
 		  audioElement.startCheck = false;
		  audioElement['pause']();
		  //console.log('init...');
	    } else {
		  if(audioElement.startCheck && ((audioElement['endTime'] && audioElement['currentTime'] >= audioElement['endTime']) || audioElement['ended'])) {
		    audioElement['pause']();
		    if(audioElement['endTime'] && audioElement['currentTime'] >= audioElement['endTime']) {
		      audioElement.load(); //重新載入, 在 iOS 才能在正確的時間播放
		    }
		    //console.log('stop ...');
		  }
	    }	  
	  });
	  console.log('create HTML5 Audio ..');
    }  
    forceHTML5Audio = typeof(forceHTML5Audio)=='boolean' && forceHTML5Audio;
    if(!forceHTML5Audio) {
      try {
	    if(!AudioPlayerAudioContext) {
		  AudioPlayerAudioContext = new (window.AudioContext || window.webkitAudioContext)();
	    }
	    //audioElement.audioContext = new (window.AudioContext || window.webkitAudioContext)();
	    audioElement.audioContext = AudioPlayerAudioContext;
	    const response = await fetch(audioSrc);
	    const arrayBuffer = await response.arrayBuffer();
	    audioElement['audioBuffer'] = await audioElement.audioContext.decodeAudioData(arrayBuffer);	  
	    audioElement['pause'] = function() { 
	      if(audioElement['source']) {
		    try {audioElement['source']['stop']();} catch(e) {}
		    try {audioElement['source']['disconnect']();} catch(e) {} // Disconnect from destination
		    audioElement['source'] = null;
		    audioElement['paused'] = true;
		    //console.log(audioElement.audioContext.state);
	      }
	    };
	    audioElement['source'] = audioElement.audioContext.createBufferSource();	  
	    audioElement['source']['buffer'] = audioElement.audioBuffer;
	    audioElement['source']['connect'](audioElement.audioContext['destination']);
	    audioElement['source']['start'](0,0,0.05);
	    audioElement['pause']();

	    console.log('create AudioContext...');
	  	  		
      } catch (e) {
	    //Web Audio API 初始化失敗&#65292;改用 HTML5 Audio API
	    createHTML5Audio();
	  }
    } else {
      createHTML5Audio();
    }
  
    return audioElement;
  }
  /**
   * Create AudioPlayer
   * @param {string} src
   * @param {boolean} forceHTML5Audio true: HTML5 Audio, false:AudioContext
   * @return {object}
   */
  var AudioPlayer = async function(src, forceHTML5Audio) {
	
	forceHTML5Audio = typeof(forceHTML5Audio)=='boolean' && forceHTML5Audio;
	
	var player = {};
	player.segments = {};
	
	player.audioElement = await AudioPlayerInit(src, forceHTML5Audio);

    function playWithHTML5Audio(start, end) {
		if(!isNaN(start) && !isNaN(end)) {
			player.audioElement['currentTime'] = start;
			player.audioElement['endTime'] = end;
			if(!player.audioElement['paused']) {
				player.audioElement['pause']();	
			}
			player.audioElement['play']();
			if(end <= start) {
				player.audioElement['pause']();
			}		
		} else {
			player.audioElement['endTime'] = 0; //設為 0 就不會在 timeupdate 中檢查時間暫停
			player.audioElement['play']();
		}		
	}
    // 使用 Web Audio API 播放段落
    function playWithWebAudio(start, end) {
	  player.audioElement['source'] = player.audioElement.audioContext['createBufferSource']();	  
	  player.audioElement['source']['buffer'] = player.audioElement['audioBuffer'];
	  player.audioElement['source']['connect'](player.audioElement.audioContext['destination']);
	  if(typeof(player.audioElement['playbackRate']) == 'number') {
		player.audioElement['source']['playbackRate']['value'] = player.audioElement['playbackRate'];
	  }
	  player.audioElement['paused'] = false;
	  player.audioElement['ended'] = false;
	  player.audioElement['source'].addEventListener('ended', function(e) {	
		player.audioElement['paused'] = true;
		player.audioElement['ended'] = true;
		//console.log('audioContext: ended...');
	  });
	  
	  if(!isNaN(start) && !isNaN(end)) {
        player.audioElement['source']['start'](0, start, end - start);	    
	    setTimeout(function(){ player.audioElement['paused'] = true;}, Math.floor((end - start)*1000));
	  } else {
	    player.audioElement['source']['start'](0);
	  }
    }
	player.setSrc = async function(src) {
		if(player.audioElement && typeof(src) == 'string') {
			if(player.audioElement['audioBuffer']) {
				const response = await fetch(src);
				const arrayBuffer = await response.arrayBuffer();
				player.audioElement['audioBuffer'] = await player.audioElement.audioContext['decodeAudioData'](arrayBuffer);
			} else {
				player.audioElement['src'] = src;
			}
		}
	};
	player.setSegments = function(segments) {
		if(segments) {
			player.segments = segments;
		}
	};
	player.playLabel = function(label, callback) {
		label = label.trim();
		var segment = player.segments[label];
		var duration = 0;
		if(segment) {
			if(typeof segment['offset'] == 'number' && typeof segment['duration']  == 'number') {
			    segment['start'] = segment['offset'];
			    segment['end'] = segment['start'] + segment['duration'];				
			}
			if(typeof segment['start'] == 'number' && typeof segment['end']  == 'number') {
	            duration = Math.floor((segment['end'] - segment['start'])*1000);
			}
		}
		if(duration > 0) {
		    player.play(segment['start'], segment['end']);
		    if(typeof(callback)=='function') {
		        setTimeout(callback, duration);
		    }
		} else {
			console.log('audio config error, label: ', label);
	    }
	};
	player.play = function(start, end) {
		if(player.audioElement['audioBuffer']) {
			playWithWebAudio(start, end)
		} else {
			playWithHTML5Audio(start, end);
		}
	};
	player.stop = function() {
		player.audioElement['pause']();
	};
    player.isPlaying = function() {
		return player.audioElement
			&& player.audioElement['currentTime'] > 0
			&& !player.audioElement['paused']
			&& !player.audioElement['ended']
			&& player.audioElement['readyState'] > 2;
	};
    player.getSpeed = function() {
		if(typeof(player.audioElement['source'])!='undefined' && typeof(player.audioElement['source']['playbackRate'])!='undefined') {
			player.audioElement['playbackRate'] = player.audioElement['source']['playbackRate']['value'];
		}
        return player.audioElement['playbackRate'];
    }
    player.setSpeed = function(speed){
		if(typeof(player.audioElement['source'])!='undefined' && typeof(player.audioElement['source']['playbackRate'])!='undefined') {
			player.audioElement['source']['playbackRate']['value'] = speed;
		}
        return player.audioElement['playbackRate'] = speed;
    }
	
	return player;
  };
  
  /**
   * 播放指定的音效
   * @param {string} action
   */
  function audioPlay(action) {
	if(action == '答對') {
		soundCorrect.play();
		//取得目前習寫字的聲音檔網址並播放
		var url = getSoundUrl();
		if(url.indexOf('.mp3') >= 0) {
			soundWord.setSrc(url);
			setTimeout(function() {
				var canPlay = practiceCfg.target && practiceCfg.target.querySelectorAll('.circlePath').length == 0;
				//如果尚未換新字才播放
				if(canPlay) {
					soundWord.play();
				}
			}, 1000);
		}
    } else if(action == '答錯') {
		soundWrong.play();
	} else if(action == '國字') {
		soundWord.play();
	}
  }
  /**
   * Audio init , load and first play
   */
  async function audioInit() {
	//var audioBase = 'https://gsyan888.github.io/html5_fun/html5_stroke_parts/assets/';
	if(!soundCombined) {
		soundCombined = await AudioPlayer(window['audioConf']['src']); //筆畫名稱音檔路徑
		soundCombined.setSegments(window['audioConf']['segments']); //筆畫名稱音檔分段設定
	} else {
		soundCombined.play(0, 0.1); soundCombined.stop();
	}
	/*
	if(!soundCorrect) {
		soundCorrect = await AudioPlayer(audioBase + 'snd_correct.mp3', !true);
	} else {	
		soundCorrect.play(); soundCorrect.stop();
	}	
	if(!soundWrong) {
		soundWrong = await AudioPlayer(audioBase + 'snd_wrong.mp3', !true);
	} else {
		soundWrong.play(); soundWrong.stop();
	}
	if(!soundWord) {
		//soundWord = await AudioPlayer(audioBase + 'snd_click.mp3', !true); 
		soundWord = await AudioPlayer(audioBase + '../../assets/sound-coin.mp3', !true);
		soundWord.play();
	}  else {
		//soundWord.play(); soundWord.stop();
	}
	*/
  }
  /**
   * Audio initialize handler
   */
  async function audioInitHandler() {
	//load audio
	audioInit(); 
	
	//first play audio and pause after 0.5 sec.
	setTimeout(function() {
		audioInit(); 
	}, 500);
	
	document.removeEventListener('mousedown', audioInitHandler);
	document.removeEventListener('touchstart', audioInitHandler);

	console.log('audio initialized ...');
  }


;

  // Coordinate system reference size for questionStrokes: 2048x2048
  const ORIGINAL_COORD_SIZE = 2048;

  const DTW_TOLERANCE_RATIO = 0.05; //相對於畫布的比率

  let CARD_CANVAS_SIZE = 240;
  let CARD_CANVAS_SIZE_SMALL = 180;
  // 定義條件&#65306;寬度小於 768px&#65288;手機等級&#65289;且為直向 (Portrait)
  //if (window.matchMedia && window.matchMedia("(max-width: 767px) and (orientation: portrait)").matches) {
  if (window.matchMedia && window.matchMedia("(orientation: portrait)").matches) {
    CARD_CANVAS_SIZE = 280; //260
    CARD_CANVAS_SIZE_SMALL = CARD_CANVAS_SIZE;
	//iPad
	if (window.matchMedia("(min-width: 768px) and (max-width: 1024px) and (orientation: portrait)").matches) {
		CARD_CANVAS_SIZE = 300;
	}
  }

  let strokesData = {};

  const LEVELS = [
    {
      targetWord: "蘋果",
      hint: "一種常見的紅色或綠色水果",
      characters: [
        { char: "蘋", questionStrokes: [[{x: 300, y: 550}, {x: 1748, y: 550}],[{x: 750, y: 350}, {x: 700, y: 800}],[{x: 1300, y: 350}, {x: 1350, y: 800}]] },
        { char: "果", questionStrokes: [[{x: 550, y: 500}, {x: 1500, y: 500}], [{x: 1024, y: 250}, {x: 1024, y: 950}], [{x: 1024, y: 500}, {x: 550, y: 850}], [{x: 1024, y: 500}, {x: 1500, y: 850}]] }
      ]
    }
  ];

  let currentLevelIndex = 0;
  let cardStates = []; // Array holding state for each character canvas
  let isListenersSetupDone = false;
  let enableHintTimeoutId = -1;

  //score and timer
  let currentScore = 0;
  let timeElapsed = 0; // 經過秒數
  let timerInterval = null;

  // DOM elements
  const levelSelect = document.getElementById('level-select');
  const hintDisplay = document.getElementById('hint-display');
  const cardsContainer = document.getElementById('cards-container');
  const btnPrev = document.getElementById('btn-prev-level');
  const btnNext = document.getElementById('btn-next-level');
  const btnClearAll = document.getElementById('btn-clear-all');
  const btnVerifyAll = document.getElementById('btn-verify-all');
  const victoryModal = document.getElementById('victory-modal');

  let soundEnabled = true;
  // 音效元素		  
  const matchSound = document.getElementById('match-sound');
  const correctSound = document.getElementById('correct-sound');
  const wrongSound = document.getElementById('click-sound'); //('wrong-sound');
  const clickSound = document.getElementById('click-sound');

  // 播放音效函數
  function playSound(sound) {
    if (soundEnabled) {
      if(soundCombined) {
        soundCombined.playLabel(sound);
	  }
	  return;
	
      sound.currentTime = 0;
      sound.play().catch(e => console.log("音效播放失敗:", e));
    }
  }

  /**
         * Smooth Catmull-Rom / Bezier stroke point interpolation
         */
  function generateHandwritingPoints(pts, pointsPerSegment = 10) {
    if (pts.length < 1) return [];
    if (pts.length === 1) return [{ x: pts[0].x, y: pts[0].y }];

    let result = [];
    if (pts.length === 2) {
      for (let j = 0; j <= pointsPerSegment; j++) {
        let t = j / pointsPerSegment;
        result.push({
          x: Math.round(pts[0].x + (pts[1].x - pts[0].x) * t),
          y: Math.round(pts[0].y + (pts[1].y - pts[0].y) * t)
        });
      }
      return result;
    }

    result.push({ x: pts[0].x, y: pts[0].y });

    for (let i = 0; i < pts.length - 1; i++) {
      let p0 = i === 0 ? pts[0] : pts[i - 1];
      let p1 = pts[i];
      let p2 = pts[i + 1];
      let p3 = i + 2 < pts.length ? pts[i + 2] : pts[i + 1];

      let cp1x = p1.x + (p2.x - p0.x) / 6;
      let cp1y = p1.y + (p2.y - p0.y) / 6;
      let cp2x = p2.x - (p3.x - p1.x) / 6;
      let cp2y = p2.y - (p3.y - p1.y) / 6;

      for (let j = 1; j <= pointsPerSegment; j++) {
        let t = j / pointsPerSegment;
        let mt = 1 - t;
        let x = (mt * mt * mt * p1.x) + (3 * mt * mt * t * cp1x) + (3 * mt * t * t * cp2x) + (t * t * t * p2.x);
        let y = (mt * mt * mt * p1.y) + (3 * mt * mt * t * cp1y) + (3 * mt * t * t * cp2y) + (t * t * t * p2.y);
        result.push({ x: Math.round(x), y: Math.round(y) });
      }
    }
    return result;
  }

  async function initGame(id, gid, sheetName, sql) {
    document.getElementById('teacher-builder').classList.add('hidden');
    document.getElementById('hint-display').innerHTML = `💡 小秘訣&#65306;左上角選單按鈕&#65292;按下有其它選項`;

    if(!isListenersSetupDone) {
      //建立 listeners
      setupListeners();
      isListenersSetupDone = true;
    }

    let urlIdiomParam = '';
    if(typeof(id) != 'string' || typeof(sql) != 'string') {
      //不是內部呼叫者, 試著由網址抓參數

      id = gup('id');
      gid = gup('gid') || null;
      colQuestion = gup('cq') || 'A';
      colHint = gup('ch') || 'B';

      if(gup('idiom')) {
        id = '1kBueULlojPOH9E3EZYEUcUAv1HfJm_wULQT1hT2m1nM';
        colQuestion = 'B';
        colHint= 'E';
      }
      sql = `SELECT ${colQuestion}, ${colHint} limit 50`;

      if(id && !/^[a-zA-Z0-9-_]{33,64}$/.test(id)) {
        //id 不是 google doc
        sql = getBankGameSql(id);
        sheetName = getBankGameSheetName(id);
        id = getBankRndSheetId(id);
        //console.log(id, sheetName, sql);
        if(!sql || !sheetName || !id) {
          showToast('遊戲代碼有問題哦! 無法繼續!', 'error', 999000);
          return;
        }
      }
    }


    updateLoadingProgress('載入資料', false, null, document.getElementById('myOuterWrapper'));

    let charAll = '';
    let targetAll = [];
    let hintAll = {};

    LEVELS.splice(0); //先清掉原有的題庫
    currentLevelIndex = 0;

    console.log('載入題庫...');
    let questions = null;
    //if(urlIdiomParam) {
    //  questions = await fetchQuestionFromeSheet('1kBueULlojPOH9E3EZYEUcUAv1HfJm_wULQT1hT2m1nM', null, 'B', 'E', sheetName);
    //} else {
    //  questions = await fetchQuestionFromeSheet(id, gid, colQuestion, colHint, sheetName);
    //}
    questions = await fetchQuestionFromeSheet(id, gid, sheetName, sql);
    if(!questions || questions.length < 1) {
      showToast('找不到任何題目! 無法繼續!', 'error', 999000);
      updateLoadingProgress('NG', true);
      return;
    }
    questions.forEach(q=>{
      const targetWord = q[0].trim();
      const hint = q[1].trim();
      const characters = [];
      LEVELS.push({targetWord, hint, characters});

      charAll += targetWord;
      targetAll.push(targetWord);
    });

    console.log('抓筆畫...');
    await fetchStrokesFromeSheet(charAll); //抓所有字的筆畫
    /*
			if(targetAll.length > 0) {
				console.log('查簡編本字典... ', targetAll.length);
				hintAll = await dictQuery(targetAll, '簡編本');
				Object.keys(hintAll).forEach(w=>{
					targetAll = targetAll.filter(item => item !== w);						
				});
				if(targetAll.length > 0) {
					console.log('查重編本字典... ', targetAll.length);
					const dict2 = await dictQuery(targetAll, '重編本');
					Object.keys(dict2).forEach(w=>{
						hintAll[w] = dict2[w];
					});
				}
			}
			console.log(hintAll);
*/			
    // Populate select dropdown
    levelSelect.innerHTML = '';
    LEVELS.forEach((lvl, idx) => {
      const opt = document.createElement('option');
      opt.value = idx;
      //opt.innerHTML = `第 ${idx + 1} 關&#65306;${lvl.targetWord}`;
      opt.innerHTML = `第 ${idx + 1} 關`;
      levelSelect.appendChild(opt);
    });

    for(i in LEVELS) {
      let targetWord = LEVELS[i].targetWord;
      //await fetchStrokesFromeSheet(targetWord);
      LEVELS[i].characters = [];
      for(char of Array.from(targetWord)) {
        const radicalParts = get_radicalPartsNumber(char);
        if(strokesData[char].length > 1 && radicalParts.length == strokesData[char].length) {
          radicalParts.pop();
        }
        const questionStrokes = [];
        radicalParts.forEach(p=>{
          questionStrokes.push(strokesData[char][p-1]);
        });
        const questionInFront = radicalParts[0]==1 || (radicalParts.slice(-1)[0]!=strokesData[char].length && (radicalParts[0]-1) < strokesData[char].length/2);
        LEVELS[i].characters.push({ char, questionStrokes, radicalParts,  questionInFront});
      }
    }

    updateLoadingProgress('OK', true, null, document.getElementById('myOuterWrapper'));

    document.querySelector('.level-selector-group').classList.remove('hidden');
    document.querySelector('.cards-container').classList.remove('hidden');
    document.querySelector('.main-controls').classList.remove('hidden');

    resetGameStats(); // 歸零並開始計時

    loadLevel(currentLevelIndex);
  }


  // 打開教育百科的網址
  function openDicLink(e) {
    if(typeof(levelSelect)=='undefined' || levelSelect.children.length == 0) return;

    //如果提示中沒有 link 圖示, 或是圖示隱藏中就不能開啟教育百科
    const icon = hintDisplay.querySelector('svg');
    if(!icon || icon.classList.contains('hidden')) return;

    const baseUrl = 'https://pedia.cloud.edu.tw/Entry/Detail?title=';
    const url = baseUrl + encodeURIComponent(LEVELS[currentLevelIndex].targetWord);
    // 嘗試在新分頁開啟
    const newTab = window.open(url, '_blank');  
    // 如果被瀏覽器攔截&#65292;newTab 會是 null 或 undefined
    if (!newTab || newTab.closed || typeof newTab.closed === 'undefined') {
      // 提示使用者是否改在當前頁面開啟
      const confirmCurrentPage = confirm('開新分頁的功能被瀏覽器攔截&#65292;是否改在目前網頁開啟&#65311;\n\n注意!!遊戲會無法繼續!!');

      if (confirmCurrentPage) {
        window.location.href = url;
      }
    }
  }
  function loadLevel(index) {
    currentLevelIndex = index;
    levelSelect.value = index;
    const level = LEVELS[index];
    const icon = '<svg xmlns="http://www.w3.org/2000/svg" class="hidden" viewBox="0 0 24 24" width="16" height="16" color="currentColor" fill="none" class="mr-1.5"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"></path></svg>';
    hintDisplay.innerHTML = `💡 提示&#65306;${level.hint} ${icon}`;
    hintDisplay.title = '提示';
    hintDisplay.style.cursor = 'unset';

    try{
      clearTimeout(enableHintTimeoutId);
    }catch(err){}
    //5秒後讓教育百科的連結可以使用
    enableHintTimeoutId = setTimeout(function(){
      const icon = hintDisplay.querySelector('svg');
      if(icon) {
        icon.classList.remove('hidden');
        hintDisplay.title = '真的想不出來! 按這裡查教育百科&#12290;';
        hintDisplay.style.cursor = 'pointer';
      }
    }, 5000); 

    cardsContainer.scrollTop = 0;
    cardsContainer.scrollLeft = 0;
    cardsContainer.innerHTML = '';
    cardStates = [];

    btnPrev.disabled = index === 0;
    btnNext.disabled = index === LEVELS.length - 1;


    // === 新增&#65306;根據總字數動態計算合適的佈局 ===
	/*
    const totalChars = level.characters.length;
    // 超過4個字就折成2排
    const cols = totalChars <= 4 ? totalChars : Math.ceil(totalChars / 2);
    const rows = totalChars <= 4 ? 1 : 2;
    
    // 設定 CSS 變數交給畫面渲染 (預留 gap 空間避免換行)
    cardsContainer.style.setProperty('--card-max-width', `calc(${100 / cols}% - 12px)`);
    cardsContainer.style.setProperty('--card-rows', rows);
	*/
    // =========================================

    // Generate card for each character in phrase
    level.characters.forEach((charObj, charIdx) => {
      createCharacterCard(charObj, charIdx, level.characters.length);
    });
    const msg = ['加油&#65281;', "Let's go!", '衝了&#65281;'];
    showToast(`請看提示後完成 ${level.characters.length} 張字卡, ${msg[Math.floor(Math.random()*msg.length)]}`, 'info');
  }

  function createCharacterCard(charObj, charIdx, totalChars) {
    const cardEl = document.createElement('div');
    cardEl.className = totalChars < 3?'char-card' : 'char-card small';			
    //let card_canvas_size = totalChars < 3?CARD_CANVAS_SIZE : CARD_CANVAS_SIZE_SMALL;
	
    cardEl.className = 'char-card'; // 統一使用同一個 class&#65292;移除 small    
    // 內部繪製解析度統一保持 240&#65292;CSS 會自動處理縮放顯示
    let card_canvas_size = 240;	

    const cardId = `card-${charIdx}`;
    const canvasId = `canvas-${charIdx}`;

    cardEl.innerHTML = `
                <div class="card-header">
					<div>
						<div class="char-slot-status"></div>
						<span class="char-slot-label">第 ${charIdx + 1} / ${totalChars} 字</span>
  </div>
                    <span class="status-badge pending" id="badge-${charIdx}">未驗證</span>
  </div>
                <div class="canvas-wrapper">
                    <!-- canvas id="${canvasId}" width="240" height="240"></canvas -->
                    <canvas id="${canvasId}" width="${card_canvas_size}" height="${card_canvas_size}"></canvas>				
  </div>
                <div class="card-actions">
                    <button class="btn-secondary" style="flex:1" id="undo-${charIdx}">上一步</button>
                    <button class="btn-danger" style="flex:1" id="clear-${charIdx}">重寫</button>
  </div>
            `;
			
			
cardEl.innerHTML = `
        <div class="card-header">
            <div>
                <div class="char-slot-status"></div>
                <span class="char-slot-label">第 ${charIdx + 1} / ${totalChars} 字</span>
            </div>
            <span class="status-badge pending" id="badge-${charIdx}">未驗證</span>
        </div>
        <div class="canvas-wrapper">
            <!-- 內部維持固定高解析度確保 DTW 辨識不受影響 -->
            <canvas id="${canvasId}" width="${card_canvas_size}" height="${card_canvas_size}"></canvas>				
        </div>
        <div class="card-actions">
            <button class="btn-secondary" style="flex:1" id="undo-${charIdx}">上一步</button>
            <button class="btn-danger" style="flex:1" id="clear-${charIdx}">重寫</button>
        </div>
    `;			

    cardsContainer.appendChild(cardEl);

    const canvas = document.getElementById(canvasId);
    const ctx = canvas.getContext('2d');

    const state = {
      index: charIdx,
      targetChar: charObj.char,
      questionStrokes: charObj.questionStrokes,
      radicalParts: charObj.radicalParts,
      questionInFront: charObj.questionInFront, //true: 題目筆畫在字前段
      userStrokes: [],
      activeStrokes: {}, // [新增] 用於多點觸控追蹤
      canvas: canvas,
      ctx: ctx,
      status: 'pending',
      score: 0
    };

    cardStates.push(state);

    // Event Listeners for drawing
    setupCanvasEvents(state);

    // Buttons
    document.getElementById(`undo-${charIdx}`).addEventListener('click', () => {
      if (state.userStrokes.length > 0) {
        state.userStrokes.pop();
        if(state.userStrokes.length + state.questionStrokes.length == strokesData[state.targetChar].length) {
          updateCardStatus(state, 'yellow');
        } else {
          updateCardStatus(state, 'pending');
        }					
        redrawCardCanvas(state);
      }
    });

    document.getElementById(`clear-${charIdx}`).addEventListener('click', () => {
      state.userStrokes = [];
      updateCardStatus(state, 'pending');
      redrawCardCanvas(state);
    });

    redrawCardCanvas(state);
  }
  function calculateTotalDistance(points) {
    let totalDistance = 0;

    for (let i = 1; i < points.length; i++) {
      const p1 = points[i - 1];
      const p2 = points[i];

      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;

      totalDistance += Math.sqrt(dx * dx + dy * dy);
    }

    return totalDistance;
  }
  function isValidStroke(stroke) {
    // 1. 點數太少&#65292;直接視為無效
    if (!stroke || stroke.length < 3) return false;

    // 2. 計算起點與終點的直線距離
    const start = stroke[0];
    const end = stroke[stroke.length - 1];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const straightLineDistance = Math.sqrt(dx * dx + dy * dy);

    // 閥值設定&#65288;可根據實際畫布大小與裝置稍微調整&#65289;
    const MIN_STRAIGHT_DISTANCE = 8; // 起終點至少要相距 8 像素

    // 如果起終點拉得夠開&#65292;就是有效塗鴉
    if (straightLineDistance >= MIN_STRAIGHT_DISTANCE) {
      return true;
    }

    // 3. 如果起終點很近&#65292;但它可能是一圈封閉的圓形&#65288;例如畫一個 0&#65289;
    // 此時才需要去計算前面的&#12300;總移動距離&#12301;
    const totalDistance = calculateTotalDistance(stroke); // 使用上一題的函式
    const MIN_TOTAL_DISTANCE = 20; // 繞了一圈的總長度閥值

    return totalDistance >= MIN_TOTAL_DISTANCE;
  }

  //改為支援多點
  function setupCanvasEvents(state) {
    const canvas = state.canvas;

    // 將 clientX/Y 轉換為 Canvas 內部座標
    function getPos(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      return {
        x: Math.round((clientX - rect.left) * scaleX),
        y: Math.round((clientY - rect.top) * scaleY),
        time: Date.now()
      };
    }

    // --- 滑鼠事件支援 ---
    function onMouseDown(e) {
      e.preventDefault();
      state.activeStrokes['mouse'] = [getPos(e.clientX, e.clientY)];
      updateCardStatus(state, 'pending');
      redrawCardCanvas(state);
    }

    function onMouseMove(e) {
      if (!state.activeStrokes['mouse']) return;
      e.preventDefault();
      state.activeStrokes['mouse'].push(getPos(e.clientX, e.clientY));
      redrawCardCanvas(state);
    }

    function onMouseUp(e) {
      if (!state.activeStrokes['mouse']) return;
      e.preventDefault();
      const stroke = state.activeStrokes['mouse'];
      //if (stroke.length > 0) {
      if(isValidStroke(stroke)) {
        state.userStrokes.push(stroke);
        //檢查筆畫數量及以 DTW 檢查相似度
        if(state.userStrokes.length + state.questionStrokes.length == strokesData[state.targetChar].length) {
          updateCardStatus(state, 'yellow');
          const dtwOk = verifyStrokesDTW(state);
          if(dtwOk) {
            updateCardStatus(state, 'dtw-ok');
          }
        }
      }
      delete state.activeStrokes['mouse'];
      redrawCardCanvas(state);
    }

    // --- 多點觸控 (Touches) 事件支援 ---
    function onTouchStart(e) {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        state.activeStrokes[touch.identifier] = [getPos(touch.clientX, touch.clientY)];
      }
      updateCardStatus(state, 'pending');
      redrawCardCanvas(state);
    }

    function onTouchMove(e) {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        if (state.activeStrokes[touch.identifier]) {
          state.activeStrokes[touch.identifier].push(getPos(touch.clientX, touch.clientY));
        }
      }
      redrawCardCanvas(state);
    }

    function onTouchEnd(e) {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const touch = e.changedTouches[i];
        if (state.activeStrokes[touch.identifier]) {
          const stroke = state.activeStrokes[touch.identifier];
          //if (stroke.length > 0) {
          if(isValidStroke(stroke)) {
            state.userStrokes.push(stroke);
            //檢查筆畫數量及以 DTW 檢查相似度
            if(state.userStrokes.length + state.questionStrokes.length == strokesData[state.targetChar].length) {
              updateCardStatus(state, 'yellow');
              const dtwOk = verifyStrokesDTW(state);
              if(dtwOk) {
                updateCardStatus(state, 'dtw-ok');
              }
            }            
          }
          delete state.activeStrokes[touch.identifier];
        }
      }
      redrawCardCanvas(state);
    }

    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('mouseout', onMouseUp);

    // 設定 passive: false 以允許 preventDefault 防止螢幕跟著滾動
    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd, { passive: false });
    canvas.addEventListener('touchcancel', onTouchEnd, { passive: false });
  }

  function redrawCardCanvas(state) {
    const ctx = state.ctx;
    const w = state.canvas.width;
    const h = state.canvas.height;

    ctx.clearRect(0, 0, w, h);

    // 1. Scale and draw question strokes
    const scaleX = w / ORIGINAL_COORD_SIZE;
    const scaleY = h / ORIGINAL_COORD_SIZE;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 7;
    ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--question-stroke').trim() || '#38bdf8';

    state.questionStrokes.forEach(stroke => {
      const scaledPts = stroke.map(p => ({ x: p.x * scaleX, y: p.y * scaleY }));
      const densePts = generateHandwritingPoints(scaledPts, 12);

      if (densePts.length > 0) {
        ctx.beginPath();
        ctx.moveTo(densePts[0].x, densePts[0].y);
        for (let i = 1; i < densePts.length; i++) {
          ctx.lineTo(densePts[i].x, densePts[i].y);
        }
        ctx.stroke();
      }
    });

    // 2. Draw user strokes
    ctx.lineWidth = 5;
    ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--user-stroke').trim() || '#f1f5f9';

    state.userStrokes.forEach(stroke => drawLine(ctx, stroke));
    Object.values(state.activeStrokes).forEach(stroke => drawLine(ctx, stroke));			
  }

  function drawLine(ctx, stroke) {
    if (stroke.length === 0) return;
    ctx.beginPath();
    ctx.moveTo(stroke[0].x, stroke[0].y);
    for (let i = 1; i < stroke.length; i++) {
      ctx.lineTo(stroke[i].x, stroke[i].y);
    }
    ctx.stroke();
  }

  function updateCardStatus(state, status, text = null) {
    state.status = status;
    const badge = document.getElementById(`badge-${state.index}`);
    badge.className = `status-badge ${status}`;

    if (text) {
      badge.innerHTML = text;
    } else {
      switch(status) {
        case 'pending': badge.innerHTML = '未驗證'; break;
        case 'loading': badge.innerHTML = '辨識中...'; break;
        case 'success': badge.innerHTML = '&#10003; 正確'; break;
        case 'error': badge.innerHTML = '&#10007; 錯誤'; break;
        case 'total-error': badge.innerHTML = '&#10007; 筆畫數不對'; break;
        case 'dtw-ok':
          if(state.score == 0) {
            //還沒加過分者,相似度高就加分
            addScore(5);
            state.score += 5;
            showToast(`"${state.targetChar}" +5分!`, 'info');
			playSound('完成');
          }
          break;
      }
    }
    const charSlotStatus = badge.parentElement.querySelector('.char-slot-status');
    if(charSlotStatus) {
      charSlotStatus.className = `char-slot-status ${status}`;
    }
  }

  function formatStrokeForGoogle(points, startTime = 0) {
    let xs = [], ys = [], times = [];
    let currentTime = startTime;

    points.forEach(pt => {
      xs.push(pt.x);
      ys.push(pt.y);
      times.push(pt.time !== undefined ? pt.time : currentTime);
      if (pt.time === undefined) currentTime += 15;
    });
    return [xs, ys, times];
  }

  async function verifyCharacter(state) {
    updateCardStatus(state, 'loading');

    const w = state.canvas.width;
    const h = state.canvas.height;
    const scaleX = w / ORIGINAL_COORD_SIZE;
    const scaleY = h / ORIGINAL_COORD_SIZE;

    let inkData = [];
    let mockTime = 0;

    let questionInkData = [];
    let userInkData = [];

    // Prepare Question Ink Data
    state.questionStrokes.forEach(stroke => {
      const scaledPts = stroke.map(p => ({ x: p.x * scaleX, y: p.y * scaleY }));
      let densePts = generateHandwritingPoints(scaledPts, 10);
      let [xs, ys, times] = formatStrokeForGoogle(densePts, mockTime);
      //inkData.push([xs, ys, times]);
      questionInkData.push([xs, ys]);
      mockTime = times[times.length - 1] + 300;
    });

    // Prepare User Ink Data
    if (state.userStrokes.length > 0) {
      const firstUserTime = state.userStrokes[0][0].time;
      state.userStrokes.forEach(stroke => {
        let xs = [], ys = [], times = [];
        stroke.forEach(pt => {
          xs.push(pt.x);
          ys.push(pt.y);
          times.push(pt.time - firstUserTime + mockTime + 500);
        });
        //inkData.push([xs, ys, times]);
        //inkData.push([xs, ys]);
        userInkData.push([xs, ys]);
      });
    }
    //依題目是先寫還是後寫, 組合使用者的筆跡
    //if(state.questionInFront) {
    //	inkData = questionInkData.concat(inkData);
    //} else {
    //	inkData = inkData.concat(questionInkData);
    //}

    let total = userInkData.length + questionInkData.length;
    let idx = 0;
    let qIdx = JSON.parse(JSON.stringify(state.radicalParts));
    while(idx < total && (userInkData.length>0 || questionInkData.length > 0)) {
      if(qIdx.length > 0 && qIdx[0]-1 == idx && questionInkData.length > 0) {
        inkData.push(questionInkData[0]);
        questionInkData.splice(0,1);
        qIdx.splice(0,1);
      } else if(userInkData.length > 0) {
        inkData.push(userInkData[0]);
        userInkData.splice(0,1);
      }
      idx++;
    }
    if(questionInkData.length > 0) {
      inkData = inkData.concat(questionInkData);
    }
    if(userInkData.length>0) {
      inkData = inkData.concat(userInkData);
    }

    const payload = {
      app_version: 0.4,
      api_level: "537.36",
      device: window.navigator.userAgent,
      input_type: 0,
      options: "enable_pre_space",
      requests: [{
        writing_guide: { width: w, height: h },
        pre_context: "",
        max_num_results: 10,
        max_completions: 0,
        language: "zh-TW",
        ink: inkData
      }]
    };

    try {
      const res = await fetch('https://inputtools.google.com/request?itc=zh-hant-t-i0-handwrit&app=autocompletion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (data[0] === 'SUCCESS' && data[1] && data[1][0] && data[1][0][1]) {
        const candidates = data[1][0][1];
        const topMatch = candidates.filter(c=>c.length==1)[0] || candidates[0];

        // Check if expected character is in top candidates
        //if (candidates.slice(0, 3).includes(state.targetChar)) {
        if (topMatch === state.targetChar) {
          updateCardStatus(state, 'success', `&#10003; ${state.targetChar}`);
          return true;
        } else {
          updateCardStatus(state, 'error', `&#10007; 猜測: ${topMatch || '?'}`);
          return false;
        }
      } else {
        throw new Error('API format error');
      }
    } catch (err) {
      console.error(err);
      updateCardStatus(state, 'error', '連線失敗');
      return false;
    }
  }

  function triggerVictory() {
    stopTimer(); // 停止計時
    showToast('+10 分!', 'info');
    addScore(10);		  

    const currentLevel = LEVELS[currentLevelIndex];
    //const isLastLevel = (currentLevelIndex === LEVELS.length - 1);

    const levelSelectOption = Array.from(document.querySelectorAll('#level-select option'));

    levelSelectOption[currentLevelIndex].disabled = true;

    const isLastLevel = levelSelectOption.filter(e=>!e.disabled).length == 0;

    // 1. 設定 Modal 標題與內文
    const modalTitle = document.getElementById('modal-title');
    const modalBody = document.getElementById('modal-body');
    const modalBtn = document.getElementById('btn-modal-next');

    // 將成績顯示在 Modal 文字中
    const statsHtml = `<div style="margin: 10px 0; color: #fbbf24; font-size: 16px;">
        &#9201;&#65039; 耗時: ${formatTime(timeElapsed)} &#65372; &#11088; 總分: ${currentScore}
  </div>`;

    if (isLastLevel) {
      modalTitle.innerHTML = "🏆 全部挑戰完成&#65281;";
      modalBody.innerHTML = `太棒了&#65281;你完成了最後一個詞語&#65306;&#12300;<b>${currentLevel.targetWord}</b>&#12301;&#65281;<br>${statsHtml}所有關卡都已破關&#65281;`;
      modalBtn.innerHTML = "從頭開始玩";
      //playSound(matchSound);
	  playSound('完成');
    } else {
      modalTitle.innerHTML = `&#12300;${currentLevel.targetWord}&#12301; 過關&#65281;`;
      // 說明文字改為提示上下對照
      modalBody.innerHTML = `${statsHtml}筆跡對決`;
      modalBtn.innerHTML = "進入下一關";
      //playSound(correctSound);
	  playSound('答對');
    }

    // 2. 準備 Modal 中的畫布容器
    let modalResultContainer = document.getElementById('modal-result-container');
    if (!modalResultContainer) {
      modalResultContainer = document.createElement('div');
      modalResultContainer.id = 'modal-result-container';
      modalResultContainer.style.display = 'flex';
      modalResultContainer.style.justifyContent = 'center';
      modalResultContainer.style.gap = '8px';
      modalResultContainer.style.marginTop = '12px'; 
      modalResultContainer.style.flexWrap = 'wrap';
      // 因為有上下兩張圖&#65292;稍微放大最大高度容忍值
      modalResultContainer.style.maxHeight = '220px'; 
      modalResultContainer.style.overflowY = 'auto';  

      modalBody.appendChild(modalResultContainer);
    }
    modalResultContainer.innerHTML = ''; 

    // 3. 計算 CSS 顯示的尺寸 (保持水平能塞下所有字)
    const wordLength = cardStates.length;
    const availableWidth = Math.floor(modalBody.getBoundingClientRect().width * 0.9) ;// 280; 
    const gapWidth = 8;
    const cssDisplaySize = Math.max(35, Math.min(65, Math.floor((availableWidth - (gapWidth * (wordLength - 1))) / wordLength)));

    const INTERNAL_RESOLUTION = CARD_CANVAS_SIZE; //240; 

    // 4. 動態產生 Canvas 對照組
    cardStates.forEach(state => {
      // 建立單字直行容器
      const charColumn = document.createElement('div');
      charColumn.style.display = 'flex';
      charColumn.style.flexDirection = 'column';
      charColumn.style.alignItems = 'center';
      charColumn.style.gap = '6px'; // 上下畫布的間距

      // --- A. 玩家筆跡畫布 (上) ---
      const userCanvas = document.createElement('canvas');
      userCanvas.width = INTERNAL_RESOLUTION;
      userCanvas.height = INTERNAL_RESOLUTION;
      userCanvas.style.width = `${cssDisplaySize}px`;
      userCanvas.style.height = `${cssDisplaySize}px`;
      userCanvas.style.backgroundColor = '#0b1329';
      userCanvas.style.border = '2px solid var(--card-border)';
      userCanvas.style.borderRadius = '8px';

      const userCtx = userCanvas.getContext('2d');
      // 直接將原先遊戲卡片上的 Canvas 畫面&#12300;拷貝&#12301;過來
      userCtx.drawImage(state.canvas, 0, 0, INTERNAL_RESOLUTION, INTERNAL_RESOLUTION);

      // --- B. 標準答案畫布 (下) ---
      const stdCanvas = document.createElement('canvas');
      stdCanvas.width = INTERNAL_RESOLUTION;
      stdCanvas.height = INTERNAL_RESOLUTION;
      stdCanvas.style.width = `${cssDisplaySize}px`;
      stdCanvas.style.height = `${cssDisplaySize}px`;
      stdCanvas.style.backgroundColor = '#0b1329';
      stdCanvas.style.border = '2px solid var(--card-border)';
      stdCanvas.style.borderRadius = '8px';

      const stdCtx = stdCanvas.getContext('2d');
      const scaleX = INTERNAL_RESOLUTION / ORIGINAL_COORD_SIZE;
      const scaleY = INTERNAL_RESOLUTION / ORIGINAL_COORD_SIZE;

      stdCtx.lineCap = 'round';
      stdCtx.lineJoin = 'round';
      stdCtx.lineWidth = 8; 
      stdCtx.strokeStyle = '#22c55e'; // 標準答案使用綠色區隔

      const fullStrokes = strokesData[state.targetChar];
      if (fullStrokes) {
        fullStrokes.forEach(stroke => {
          const scaledPts = stroke.map(p => ({ x: p.x * scaleX, y: p.y * scaleY }));
          const densePts = generateHandwritingPoints(scaledPts, 12);

          if (densePts.length > 0) {
            stdCtx.beginPath();
            stdCtx.moveTo(densePts[0].x, densePts[0].y);
            for (let i = 1; i < densePts.length; i++) {
              stdCtx.lineTo(densePts[i].x, densePts[i].y);
            }
            stdCtx.stroke();
          }
        });
      }

      // 將兩張畫布加入直行容器&#65292;再加入主容器
      charColumn.appendChild(userCanvas);
      charColumn.appendChild(stdCanvas);
      modalResultContainer.appendChild(charColumn);
    });

    // 5. 顯示 Modal 與碎紙花特效
    victoryModal.classList.add('active');
    startConfetti();
  }
  /**
		 * 尋找下一個未被禁用的 option 索引&#65288;支援循環&#65289;
		 * @param {HTMLSelectElement} selectElement - Select 元素
		 * @param {number} currentIdx - 目前的索引值
		 * @param {number} direction - 移動方向&#65306;1 為往下&#65288;Next&#65289;&#65292;-1 為往上&#65288;Pre&#65289;
		 * @returns {number} 回傳找到的可用索引&#65292;若全部都被禁用則回傳原索引
		 */
  function getNextPendingIndexWithLoop(selectElement, currentIdx, direction) {
    const options = selectElement.options;
    const len = options.length;

    // 如果 select 沒有選項&#65292;直接回傳原索引
    if (len === 0) return currentIdx;

    // 計算下一項的起點&#65288;並透過加 len 再取餘數&#65292;處理往上減到負數的情況&#65289;
    let nextIdx = (currentIdx + direction + len) % len;

    // 限制最多只檢查一整圈&#65288;防止所有選項都 disabled 時陷入無窮迴圈&#65289;
    let attempts = 0;
    while (attempts < len) {
      // 如果找到可用的&#65292;立即回傳
      if (!options[nextIdx].disabled) {
        return nextIdx;
      }

      // 繼續往該方向走&#65292;同樣使用餘數確保循環
      nextIdx= (nextIdx + direction + len) % len;
      attempts++;
    }

    // 如果繞了一整圈發現&#12300;所有選項都被禁用&#12301;&#65292;回傳 0, 從頭開始玩
    return 0;
  }
  function getNextPending(direction) {
    //由第幾關的選項中找到尚未完成的題目
    const levelSelect = document.querySelector('#level-select');
    return getNextPendingIndexWithLoop(levelSelect, currentLevelIndex, direction);
  }

  // Particle Confetti Animation
  function startConfetti() {
    const canvas = document.getElementById('confetti-canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    let particles = [];
    const colors = ['#38bdf8', '#818cf8', '#34d399', '#fbbf24', '#f472b6'];

    for (let i = 0; i < 80; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height - canvas.height,
        vx: (Math.random() - 0.5) * 4,
        vy: Math.random() * 4 + 2,
        size: Math.random() * 8 + 4,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }

    let animationFrame;
    function render() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size);
      });

      particles = particles.filter(p => p.y < canvas.height);
      if (particles.length > 0) {
        animationFrame = requestAnimationFrame(render);
      }
    }
    render();
  }

  // 格式化時間為 MM:SS
  function formatTime(seconds) {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  // 控制計時器
  function startTimer() {
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
      timeElapsed++;
      document.getElementById('time-display').textContent = formatTime(timeElapsed);
    }, 1000);
  }

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  // 處理加分與特效
  function addScore(points) {
    currentScore += points;
    const scoreEl = document.getElementById('score-display');
    scoreEl.textContent = currentScore;

    // 觸發 CSS 彈跳動畫
    scoreEl.classList.add('pop');
    setTimeout(() => scoreEl.classList.remove('pop'), 200);
  }

  // 遊戲完整重置 (通常綁定在&#12300;從頭開始玩&#12301;按鈕或載入網頁時)
  function resetGameStats() {
    currentScore = 0;
    timeElapsed = 0;
    document.getElementById('score-display').textContent = currentScore;
    document.getElementById('time-display').textContent = formatTime(timeElapsed);
    startTimer();
  }

  function setupListeners() {
    hintDisplay.addEventListener('click', openDicLink);

    btnVerifyAll.addEventListener('click', async () => {
      btnVerifyAll.disabled = true;
      btnVerifyAll.innerHTML = "🔍 辨識驗證中...";

      let strokeTotalNumberError = [];
      for(state of cardStates) {
        const total = strokesData[state.targetChar].length;
        if(total != (state.userStrokes.length + state.questionStrokes.length)) {		
          // 筆畫數不對
          strokeTotalNumberError.push(state.index + 1);
          updateCardStatus(state, 'total-error');					
        }
      }

      if(strokeTotalNumberError.length > 0) {
        //playSound(wrongSound);
		playSound('答錯');
        showToast(`第 ${strokeTotalNumberError.join(',')} 個字的筆畫數不對, 需要修正!`, 'error');
      } else {
        //筆畫數對才進行手寫辨識
        // Trigger recognition for all character cards concurrently
        const results = await Promise.all(cardStates.map(state => verifyCharacter(state)));


        const allPassed = results.every(res => res === true);

        if (allPassed) {
          triggerVictory();		  
        } else {
          //playSound(wrongSound);
		  playSound('答錯');
          showToast('未通過的字再檢查一下', 'warning');
        }
      }

      btnVerifyAll.disabled = false;
      btnVerifyAll.innerHTML = "送出答案";
    });

    btnClearAll.addEventListener('click', () => {
      cardStates.forEach(state => {
        state.userStrokes = [];
        updateCardStatus(state, 'pending');
        redrawCardCanvas(state);
      });
    });

    levelSelect.addEventListener('change', (e) => {
      loadLevel(parseInt(e.target.value));
    });

    btnPrev.addEventListener('click', () => {
      //if (currentLevelIndex > 0) loadLevel(currentLevelIndex - 1);
      //由第幾關的選項中找到尚未完成的題目
      loadLevel(getNextPending(-1));
    });

    btnNext.addEventListener('click', () => {
      //if (currentLevelIndex < LEVELS.length - 1) loadLevel(currentLevelIndex + 1);
      //由第幾關的選項中找到尚未完成的題目
      loadLevel(getNextPending(1));
    });


    document.getElementById('btn-modal-next').addEventListener('click', () => {
      const levelSelectOption = Array.from(document.querySelectorAll('#level-select option'));
      const isLastLevel = levelSelectOption.filter(e=>!e.disabled).length == 0;

      victoryModal.classList.remove('active');
      /*
            if (currentLevelIndex < LEVELS.length - 1) {
                loadLevel(currentLevelIndex + 1);
            } else {
                loadLevel(0); // Loop back to start
            }
			*/
      let nextLevelIdx = 0;
      if(isLastLevel){
        levelSelectOption.forEach(e=>e.disabled = false);
        nextLevelIdx = 0; // Loop back to start

        resetGameStats(); //reset score and timer
      } else {
        //由第幾關的選項中找到尚未完成的題目
        nextLevelIdx = getNextPending(1);

        startTimer();
      }
      if(nextLevelIdx >= 0 && nextLevelIdx < LEVELS.length) {
        loadLevel(nextLevelIdx);
      }			

    });

  }

  // Initialize game on window load
  //window.onload = initGame;

;


  /**
 * 在畫面顯示 Toast 提示
 * @param {string} message - 要顯示的訊息文字
 * @param {string} type - 提示類型: 'info' (預設), 'success', 'warning', 'error'
 * @param {number} duration - 顯示時間(毫秒)&#65292;預設 2500ms
 */
  function showToast(message, type = 'info', duration = 2500) {
    // 1. 確保容器存在
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      const parentElm = document.getElementById('myOuterWrapper') || document.body
      parentElm.appendChild(container);
    }

    // 2. 建立 Toast 元素
    const toast = document.createElement('div');
    toast.className = `toast-msg ${type}`;
    toast.innerHTML = message;
    container.appendChild(toast);

    // 3. 觸發滑入動畫 (使用 requestAnimationFrame 確保瀏覽器已渲染初始狀態)
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        toast.classList.add('show');
      });
    });

    // 4. 設定定時器移除 Toast
    setTimeout(() => {
      toast.classList.remove('show');
      // 等待 CSS 動畫結束後(約300ms)&#65292;從 DOM 中移除元素
      toast.addEventListener('transitionend', () => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      });
    }, duration);
  }

  function getStrokeSheetId() {
    //提供筆順資料的試算表網址 id 清單(happy2009, happy2011, happy2013 的 00-share folder 中)
    var dataSheetIdList = ['1cRQDIHe0isKNtKCvvXtP-I52d-1zCV1owDCo2cm164k',	'1m3BmNOTOIPP1j89TYX8h7Gy4p4bfmCG-YSPMGGefgks',	'1nY3sRsX21JiHnyg4UP0VhSxw2yN-m2KkKHAgoGJvvFk'];
    var rndIdx = Math.floor((new Date()).getTime()/1000 % dataSheetIdList.length);
    console.log('stroke data from: ' + 'happy' + (2009+rndIdx*2) + ' ...');
    return dataSheetIdList[rndIdx];
  }

  //async function fetchQuestionFromeSheet(id, gid, colQuestion, colHint, sheetName) {
  async function fetchQuestionFromeSheet(id, gid, sheetName, sql) {
    let results = [];
    if(typeof strokesData == 'undefined') strokesData = {};
    id = id || '1UmPVPeH2TJZU6SgB9KT53hdBVEqXAfkbzGHIM1uKUZI';
    //colQuestion = colQuestion || 'A';
    //colHint = colHint|| 'B';
    if(id) {
      const url = window['gdGetSpreadSheetUrl'](id, gid);
      //const sql = `SELECT ${colQuestion}, ${colHint} limit 50`;
      const qURL = window['gdGetSpreadSheetQueryURL'](url, sheetName, sql, 1);
      const data = await window['gdGetSpreadSheetData'](qURL, null, 200);
      if(data) {
        for(d of data) {
          if(d && d[0] && d[1]) {
            results.push([d[0], d[1]]);
          }
        }
      }
    }
    return results;
  }

  async function fetchStrokesFromeSheet(words) {
    let wordsToFetch = '';
    if(typeof strokesXMLData == 'undefined') strokesXMLData = {};
    if(typeof words == 'string') {
      words = words.replace(/[^\u3105-\u3129\u4E00-\u9FFF\u3400-\u4DFF\uF900-\uFAFF]+/g, '');
      Array.from(words).forEach(w=>{
        if(typeof strokesXMLData[w] == 'undefined') {
          wordsToFetch += w;
        }
      });

    }
    const id = getStrokeSheetId();
    if(wordsToFetch && id) {
      const url = window['gdGetSpreadSheetUrl'](id, null);
      const sql = `SELECT A,C,D WHERE "${wordsToFetch}" CONTAINS A limit 50`;
      const qURL = window['gdGetSpreadSheetQueryURL'](url, null, sql, 1);
      const data = await window['gdGetSpreadSheetData'](qURL, null, 200);
      if(data) {
        for(d of data) {
          if(typeof strokesXMLData[d[0]] == 'undefined') {
            strokesXMLData[d[0]] = (d[1]||'') + (d[2]||'');
          }
        }
      }
    }
    return strokesXMLData;
  }

  async function fetchStrokesFromeSheet(words) {
    let wordsToFetch = '';
    if(typeof strokesData == 'undefined') strokesData = {};
    if(typeof words == 'string') {
      words = words.replace(/[^\u3105-\u3129\u4E00-\u9FFF\u3400-\u4DFF\uF900-\uFAFF]+/g, '');
      words = [...new Set(words)]; //remove duplicate characters
      words.forEach(w=>{
        if(typeof strokesData[w] == 'undefined') {
          wordsToFetch += w;
        }
      });

    }  
    const id = getStrokeSheetId();
    if(wordsToFetch && id) {
      const url = window['gdGetSpreadSheetUrl'](id, null);
      const sql = `SELECT A,B WHERE "${wordsToFetch}" CONTAINS A`;
      const qURL = window['gdGetSpreadSheetQueryURL'](url, 'ai', sql, 1);
      const data = await window['gdGetSpreadSheetData'](qURL, null, 200);
      if(data) {
        for(d of data) {
          if(typeof strokesData[d[0]] == 'undefined') {
            strokesData[d[0]] = JSON.parse(d[1] || '');
          }
        }
      }
    }
    return strokesData;
  }

  /**
   * 將一行部件設定字串解析為多組部件字串陣列
   * 以stroke_parts.parts_set_separator (~)分解多個部件
   * 2021.12.23 add
   * @param {string} partsString multi parts setting string
   * @return {Array}
   */
  function splitParts(partsString) {
    var list = partsString.split(parts_set_separator);
    if(typeof(list)!='undefined' && list!=null) {
      var i=0;
      do {
        if(list[i]=='') {
          list.splice(i, 1);
        } else {
          i++;
        }
      } while(i<list.length);
    }
    return list;
  };
  /**
   * 由多組部件設定字串中, 將指定的部件設定字串轉為陣列
   * 取得一組後, 先以分號分各部件, 再以逗號分各筆畫
   * 2021.12.23 modified
   * @param {string} partsString multi parts group setting string
   * @param {number} [partSelectIndex] which parts group
   * @return {Object}
   */
  function parseParts(partsString, partSelectIndex) {
    var result = [];
    if(typeof(partSelectIndex)!='number' || partSelectIndex<0) {
      partSelectIndex = 0;
    }	
    if( typeof(partsString)=='string' && partsString.replace(/\s/g, '') != '' ) {
      //先試著分解為多部件字串 2021.12.23 add
      var partsStringList = splitParts(partsString);
      //取得指定的一組部件字串來處理
      if( partSelectIndex < partsStringList.length ) {			
        partsString = partsStringList[partSelectIndex];
        //把非數字&#12289;減號&#12289;逗號&#12289;分號的&#65292;通通去掉(2021.12.25 add)
        partsString = partsString.replace(/[^0-9\-\,\;]/g, '');
        if( partsString != '' ) {
          var parts = partsString.split(';');
          for(var i=0; i<parts.length; i++) {
            var orderNumbers = parts[i].split(',');
            for(var j=0; j<orderNumbers.length; j++) {
              if( orderNumbers[j].length > 0 ) {
                if(typeof(result[i]) == 'undefined') {
                  result[i] = [];
                }
                //用單一數字或是 x-y 指定範圍的
                var range = orderNumbers[j].match(/(\d+)-(\d+)/);
                if(range != null && range.length >=3) {
                  var min = parseInt(range[1], 10);
                  var max = parseInt(range[2], 10);
                  if( min > max ) {
                    var t = max;
                    max = min;
                    min = t;
                  }
                  for(var n=min; n<=max; n++) {
                    result[i].push(n);
                  }
                } else {
                  var orderNumber = parseInt(orderNumbers[j], 10);
                  if(!isNaN(orderNumber)) {
                    result[i].push(orderNumber);
                  }
                }
              }
            }
          }
        }
      }
    }
    return result;
  }

  /**
   * 由 stroke_parts_data 取得某個字那一行
   * @param {string} word
   */  
  function get_stroke_parts_data_line(word, data) {
    if(!data) data = window['stroke_parts_data'];
    //2025.10 stroke_parts_data 加了多音的欄位, 所以必須變更解析的方法
    var match, fields;
    var re = new RegExp('^'+word+'\t[^\t]+\t[^\n]+', 'm');
    if (data && (match = re.exec(data))) {
      fields = match[0].split(/\t/);
    }
    return fields;
  }
  /**
   * 
   */  
  function get_parts(word, data) {
    var parts = '', match;
    var fields = get_stroke_parts_data_line(word, data);
    if(fields && fields.length > 3) {
      parts = fields[3];
    }
    return parts;
  };
  function get_radicalPartsNumber(word, data) {
    var parts = [], match;
    var fields = get_stroke_parts_data_line(word, data);
    if(fields && fields.length > 8) {
      parts = parsePartsItem(fields[8]); //string to number list
    }
    return parts;
  };
  /**
   * 
   */
  function get_partsTotal(words, data) {
    var total = 0;
    for(var i=0; i<words.length; i++) {
      var p = get_parts(words[i], data);
      if(p!=='') {
        total += parseParts(p, 0).length;
      } else {
        total++;
      }
    }
    return total;
  };
  // 輔助函數&#65306;解析單一項目 (可能是單數字&#12289;多數字&#12289;或範圍)
  function parsePartsItem(item) {
    let result = [];
    let parts = item.split(",");
    for (let part of parts) {
      if (/^\d+$/.test(part)) {
        result.push(Number(part));
      } else if (/^\d+-\d+$/.test(part)) {
        let [start, end] = part.split("-").map(Number);
        if (start > end) {
          //throw new Error(`範圍錯誤: ${part}`); 
          //交換兩數
          let s = end;
          end = start;
          start = s;
        }
        for (let i = start; i <= end; i++) {
          result.push(i);
        }
      } else {
        throw new Error(`格式錯誤: ${part}`);
      }
    }
    return result;
  }
  function parsePartsSettings(input, options = { checkContinuity: false }) {
    // 主邏輯&#65306;以 "~" 分組&#65292;再以 ";" 分項
    let groups = input.split("~");
    let parsed = [];

    for (let gIndex = 0; gIndex < groups.length; gIndex++) {
      let group = groups[gIndex];
      let items = group.split(";");
      let groupResult = [];
      let seen = new Set();

      for (let item of items) {
        let numbers = parsePartsItem(item);
        for (let num of numbers) {
          if (seen.has(num)) {
            throw new Error(`重複數字: ${num} (在第 ${gIndex + 1} 組)`);
          }
          seen.add(num);
        }
        groupResult.push(numbers);
      }

      // 如果需要檢查完整性 (連續範圍)
      if (options.checkContinuity) {
        let allNums = [...seen].sort((a, b) => a - b);
        for (let i = 1; i < allNums.length; i++) {
          if (allNums[i] !== allNums[i - 1] + 1) {
            throw new Error(`缺漏或不連續: 在第 ${gIndex + 1} 組&#65292;缺少 ${allNums[i - 1] + 1}`);
          }
        }
      }

      parsed.push(groupResult);
    }

    return parsed;
  }
  /**
   * 查字典
   */
  async function dictQuery(words, dictName) {
    //簡編本: A字詞名,C部首字,D總筆畫數,E部首外筆畫數,F多音排序,G注音一式, N釋義
    //重編本: A字詞名,E部首字,F總筆畫數,G部首外筆畫數,H多音排序	,I注音一式, P釋義
    let id = '1CRg0W7uAKJZ__x0kD4zZK1Oi2aAQZMUH5G02hD-54ro'; //簡編本
    let gid = '1814219024';
    if(Array.isArray(words)) {
      words = words.join('|');
    }
    //let sql = `SELECT A,C,D,E,F,G WHERE "${words}" CONTAINS A ORDER BY A,F`;
    //let sql = `SELECT A,G,N WHERE A="${words}"`;	
    let sql = `SELECT A,N WHERE A matches "(${words})"`
    if(dictName == '重編本') {
      id = '1E3BANsZW1hv_4JZYM8giujvIeWNBi7WPOY8M55JMglQ';
      gid = '1369904598';
      //sql =  `SELECT A,E,F,G,H,I WHERE "${words}" CONTAINS A ORDER BY A,H`;
      //sql =  `SELECT A,,I,P WHERE A="${words}"`;
      //sql =  `SELECT A,I,P WHERE "${words}" CONTAINS A`;
      sql =  `SELECT A,P WHERE A matches "${words}"`;
    }
    const sheet = '';
    const headers = 0;
    if (id != '' && typeof(gdGetSpreadSheetUrl) == 'function') {
      const sheetUrl = gdGetSpreadSheetUrl(id, gid);
      const queryUrl = gdGetSpreadSheetQueryURL(sheetUrl, sheet, sql, headers);
      //取得試算表的資料
      var data = await gdGetSpreadSheetData(queryUrl, null, 200); //url, callback, timeoutTotal	  
      //console.log(data);
      const results = {};
      data.forEach(d=>{	  
        if(d[0] && d[1]) {
          results[d[0].trim()] = d[1].split('&#12290;')[0].replace(/(^\d+\.|&#12290;$)/, '')+'&#12290;';
        }
      });
      return results;
    }
  }

  /**
	* 載入中的動畫
	*/
  function updateLoadingProgress(percent, finish, callback, parentElm) {
    var loadingRing = document.querySelector('.loading-ring');
    if (!loadingRing) {
      loadingRing = document.createElement('div');
      loadingRing.setAttribute('class', 'loading-ring');
      (parentElm || document.querySelector('#gameWrapper') || document.body).appendChild(loadingRing);
      if(window.getComputedStyle(loadingRing.parentElement)['position'] == 'relative') {
        loadingRing.style.position = 'absolute';
      }
    }
    var style = '';
    if(typeof(percent) == 'string' && percent.length > 1) { 
      style = ' style="font-size:' + Math.max(Math.floor(6/percent.length), 1) + 'rem;"'; //15vmin
    }	
    loadingRing.innerHTML = '<label' + style + '>' + (typeof(percent) == 'string' ? percent : percent.toFixed(0)) + '</label>';
    if (finish || (!isNaN(percent) && Number(percent) >= 100)) {
      loadingRing.remove();
      if(typeof(callback)=='function') {
        callback();
      }
    }
  } 
  /**
   * get url param
   * @param {string} name
   * @param {string} url
   * @return {string}
   */
  function gup(name, url) {
    if (typeof(url) != 'string')
      url = window.location.href;
    name = name.replace(/[\[]/, "\\\[").replace(/[\]]/, "\\\]");
    var regexS = "[\\?&]" + name + "=([^&#]*)";
    var regex = new RegExp(regexS);
    var results = regex.exec(url);
    if (results == null)
      return "";
    else
      return decodeURIComponent(results[1]); //解碼後再回傳
  }
  // 開啟自訂題庫遊戲網址產生器
  function openBuilder() {
    updateLoadingProgress('STOP', true);
    document.querySelector('.level-selector-group').classList.add('hidden');
    document.querySelector('.cards-container').classList.add('hidden');
    document.querySelector('.main-controls').classList.add('hidden');
    document.getElementById('hint-display').innerHTML = `💡 提示&#65306;使用 Google 試算表自訂題庫`;
    document.getElementById('teacher-builder').classList.remove('hidden');	
  }  

;

  let sheetData = { id: '', gid: '', columns: [], rows: [] };

  /**
 * 使用 JSONP 繞過 CORS 抓取 Google 試算表資料 (支援 file:// 本地開網頁)
 * @param {string} sheetId - 試算表 ID
 * @param {string} gid - 工作表 GID (預設 '0')
 * @param {string} query - SQL 查詢語法, 例: 'select A, B'
 * @returns {Promise<Object>} - 解析後的完整 JSON 資料物件
 */
  function fetchGoogleSheetJSONP(sheetId, gid = '0', query = '') {
    return new Promise((resolve, reject) => {
      // 產生獨一無二的 callback 函數名稱&#65292;避免衝突
      const callbackName = 'gsheet_cb_' + Math.random().toString(36).substr(2, 9);

      // 建立動態 script 標籤
      const script = document.createElement('script');
      let url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=responseHandler:${callbackName}&gid=${gid}`;
      if (query) {
        url += `&tq=${encodeURIComponent(query)}`;
      }
      script.src = url;

      // 設定逾時保護 (10秒未回應判定失敗)
      const timeout = setTimeout(() => {
        cleanup();
        reject(new Error('讀取逾時&#65292;請檢查 Sheet ID 或網路連線'));
      }, 10000);

      // 註冊全域 Callback 供 Google 呼叫
      window[callbackName] = function (data) {
        cleanup();
        if (data && data.status === 'error') {
          reject(new Error(data.errors?.[0]?.detailed_message || '試算表讀取錯誤'));
        } else {
          resolve(data); // 直接拿到 Google 解析好的 JSON 物件
        }
      };

      // 腳本載入失敗處理 (例如網址無效)
      script.onerror = function () {
        cleanup();
        reject(new Error('無法載入資料&#65281;請確認網址正確&#65292;且已設定為&#12300;知道連結的任何人均可檢視&#12301;'));
      };

      // 清理垃圾 (移除 script 標籤與全域 callback)
      function cleanup() {
        clearTimeout(timeout);
        if (script.parentNode) script.parentNode.removeChild(script);
        delete window[callbackName];
      }

      // 將 script 插入 DOM 觸發請求
      document.body.appendChild(script);
    });
  }

  // 1. 解析 Google Sheet 網址
  async function processUrl() {
    const url = document.getElementById('sheet-url-input').value;
    const errorMsg = document.getElementById('url-error');

    const idMatch = url.match(/\/d\/([a-zA-Z0-9-_]+)/);
    const gidMatch = url.match(/[#&]gid=([0-9]+)/);

    if (!idMatch) {
      errorMsg.style.display = 'block';
      return;
    }

    errorMsg.style.display = 'none';
    sheetData.id = idMatch[1];
    sheetData.gid = gidMatch ? gidMatch[1] : '0';

    updateLoadingProgress('載入中', false, null, document.getElementById('myOuterWrapper'));
    try {
      // &#12304;改用 JSONP 呼叫&#12305;
      const data = await fetchGoogleSheetJSONP(sheetData.id, sheetData.gid);

      sheetData.columns = data.table.cols.map((col, index) => String.fromCharCode(65 + index)); 
      sheetData.rows = data.table.rows.slice(0, 5); // 預覽前 5 筆

      document.getElementById('tab2-btn').disabled = false;
      document.getElementById('tab3-btn').disabled = false;

      buildSelectOptions();

      // 傳入對應的下拉選單 ID&#65292;讓表格知道點擊時要更新誰
      renderPreview('preview-table-cq', 'cq-select');
      renderPreview('preview-table-ch', 'ch-select');		

      highlightColumn('cq-select');
      highlightColumn('ch-select');		

      goToStep(2);
    } catch (err) {
      alert(err.message);
      console.error(err);
    }
    updateLoadingProgress('OK', true);
  }

  // 2. 切換分頁
  function goToStep(step) {
    const total = document.querySelectorAll('.step-content').length;
    if(step < total) {
      document.getElementById('tab4-btn').disabled = true;
    }
    document.querySelectorAll('.step-content').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));

    document.getElementById(`step${step}`).classList.add('active');
    document.querySelector(`.tabs button:nth-child(${step})`).classList.add('active');
  }

  // 3. 建立下拉選單 (A, B, C...)
  function buildSelectOptions() {
    const cqSelect = document.getElementById('cq-select');
    const chSelect = document.getElementById('ch-select');
    cqSelect.innerHTML = ''; chSelect.innerHTML = '';

    sheetData.columns.forEach(col => {
      cqSelect.add(new Option(`欄位 ${col}`, col));
      chSelect.add(new Option(`欄位 ${col}`, col));
    });
    // 預設提示欄位選 B (若有的話)
    if (sheetData.columns.length > 1) chSelect.value = sheetData.columns[1];
  }

  // 4. 渲染預覽表格
  function renderPreview(containerId) {
    const container = document.getElementById(containerId);
    let html = '<table class="preview-table"><thead><tr>';

    // 標題列
    sheetData.columns.forEach(col => html += `<th data-col="${col}">${col}</th>`);
    html += '</tr></thead><tbody>';

    // 資料列
    sheetData.rows.forEach(row => {
      html += '<tr>';
      row.c.forEach((cell, i) => {
        const colLetter = sheetData.columns[i];
        const val = cell ? cell.v : '';
        html += `<td data-col="${colLetter}">${val}</td>`;
      });
      html += '</tr>';
    });
    html += '</tbody></table>';
    container.innerHTML = html;
  }
  // 4. 渲染預覽表格 (加入 selectId 參數與 onclick 事件)
  function renderPreview(containerId, selectId) {
    const container = document.getElementById(containerId);
    let html = '<table class="preview-table"><thead><tr>';

    // 標題列 (加入 onclick 呼叫 handleTableClick)
    sheetData.columns.forEach(col => {
      html += `<th data-col="${col}" onclick="handleTableClick('${col}', '${selectId}')">${col}</th>`;
    });
    html += '</tr></thead><tbody>';

    // 資料列 (加入 onclick 呼叫 handleTableClick)
    sheetData.rows.forEach(row => {
      html += '<tr>';
      row.c.forEach((cell, i) => {
        const colLetter = sheetData.columns[i];
        const val = cell ? cell.v : '';
        html += `<td data-col="${colLetter}" onclick="handleTableClick('${colLetter}', '${selectId}')">${val}</td>`;
      });
      html += '</tr>';
    });
    html += '</tbody></table>';
    container.innerHTML = html;
  }

  // 新增&#65306;處理點擊表格格子的連動動作
  function handleTableClick(col, selectId) {
    // 1. 更新對應的下拉選單數值
    document.getElementById(selectId).value = col;
    // 2. 觸發高亮視覺更新
    highlightColumn(selectId);
  }
  // 5. 高亮使用者選擇的欄位
  function highlightColumn(selectId) {
    const selectedCol = document.getElementById(selectId).value;
    const containerId = selectId === 'cq-select' ? 'preview-table-cq' : 'preview-table-ch';
    const container = document.getElementById(containerId);

    container.querySelectorAll('td, th').forEach(el => el.classList.remove('highlight'));
    container.querySelectorAll(`[data-col="${selectedCol}"]`).forEach(el => el.classList.add('highlight'));
  }

  // 6. 產生最終網址與 QR Code
  function generateGame() {
    document.getElementById('tab4-btn').disabled = false;
    goToStep(4);

    const cq = document.getElementById('cq-select').value;
    const ch = document.getElementById('ch-select').value;

    // 取得當前網頁基礎網址 (老師可能把這個工具跟遊戲放在同一個網站)
    // 若遊戲在不同網址&#65292;請把 window.location.origin + window.location.pathname 改成您的遊戲網址
    const baseUrl = window.location.origin + window.location.pathname; 
    const finalUrl = `${baseUrl}?id=${sheetData.id}&gid=${sheetData.gid}&cq=${cq}&ch=${ch}`;

    document.getElementById('final-url').value = finalUrl;

    // 使用公開 API 產生 QR Code
    document.getElementById('qrcode-img').src = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(finalUrl)}`;
  }

  // 7. 輔助功能
  function copyUrl() {
    const input = document.getElementById('final-url');
    input.select();
    document.execCommand('copy');
    showToast("網址已複製到剪貼簿&#65281;");
  }

  function testGame() {
    window.open(document.getElementById('final-url').value, '_blank');
  }


  // 開啟側邊欄
  function openSidebar() {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebar-overlay').classList.add('active');
  }

  // 關閉側邊欄
  function closeSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-overlay').classList.remove('active');
  }

  // --- 以下為自訂功能的範例 ---

  function customAction1() {
    // 這裡放入您的自訂邏輯
    console.log("執行了功能一&#65281;");

    // 如果您有加入我們之前寫的 toast 函式&#65292;可以呼叫它給予回饋
    if (typeof showToast === 'function') {
      showToast("已執行功能一", "success", 1500);
    } else {
      alert("執行了功能一");
    }

    // 執行完畢&#65292;自動關閉側邊欄
    closeSidebar();
  }

  function customAction2() {
    // 這裡放入您的自訂邏輯
    console.log("執行了功能二&#65281;");

    // 執行完畢&#65292;自動關閉側邊欄
    closeSidebar();
  }
  // 打開題庫選單
  function openBankModal() {
    document.getElementById('hint-display').innerHTML = `💡 小秘訣&#65306;左上角選單按鈕&#65292;按下有其它選項`;

    document.getElementById('teacher-builder').classList.add('hidden');

    // 隱藏可能已經顯示的 QR Code Modal
    document.getElementById('qrcode-modal-overlay').classList.remove('active');

    // 顯示v Modal
    document.getElementById('bank-modal-overlay').classList.add('active');
  }

  // 關閉題庫選單
  function closeBankModal() {
    document.getElementById('bank-modal-overlay').classList.remove('active');
  }

  // 取得目前的選擇參數並組裝成網址
  function getSelectedGameUrl() {
    const semester = document.getElementById('bank-semester').value;
    const grade = document.getElementById('bank-grade').value;
    const press = document.getElementById('bank-press').value;
    const lesson = document.getElementById('bank-lesson').value.padStart(2, '0');
    const type = document.getElementById('bank-type').value;
    const pressCode = {'南一':'n', '康軒':'k', '翰林':'h'};

    // 取得當前網址並清除原本的參數&#65292;加上新的題庫參數
    const baseUrl = window.location.origin + window.location.pathname;
    return `${baseUrl}?id=${type}${semester}${pressCode[press]}${grade}${lesson}`;
  }


  // ==========================================
  // 以下是更新與新增的 QR Code Modal 相關邏輯
  // ==========================================

  // 動作&#65306;產生大版 QR Code 並切換 Modal
  function generateBankQRCode() {
    const gameUrl = getSelectedGameUrl();

    // 1. 設定大張的 QR Code 圖片 (解析度提升到 250x250)
    document.getElementById('qrcode-large-img').src = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(gameUrl)}`;

    // 2. 將網址填入輸入框
    document.getElementById('qrcode-large-url').value = gameUrl;

    // 3. 隱藏&#12300;題庫選單&#12301;&#65292;顯示&#12300;QR Code 專屬選單&#12301;
    document.getElementById('bank-modal-overlay').classList.remove('active');
    document.getElementById('qrcode-modal-overlay').classList.add('active');
  }

  // 關閉 QR Code 視窗&#65292;並&#12304;返回&#12305;題庫選單
  function closeQRCodeModal() {
    // 隱藏 QR Code Modal
    document.getElementById('qrcode-modal-overlay').classList.remove('active');
    // 重新顯示題庫選單 Modal
    document.getElementById('bank-modal-overlay').classList.add('active');
  }

  // 輔助功能&#65306;複製專屬視窗中的網址
  function copyLargeUrl() {
    const input = document.getElementById('qrcode-large-url');
    input.select();
    document.execCommand('copy');

    if (typeof showToast === 'function') {
      showToast("網址已複製&#65281;", "success", 1500);
    } else {
      alert("網址已複製&#65281;");
    }
  }
  // 將內建題庫的 id 轉為查試算表用的 sql
  function getBankGameSql(id) {
    let sql = '';
    const match = id.match(/(idioms|words)(\d+)([nkh])(\d+)$/);
    if(match) {
      const type = match[1];
      const semester = match[2];
      const pressCode = match[3];
      const colLesson = match[4];
      const colYear = semester.slice(0, -1);
      const colSemester = semester.slice(-1);
      //const pressName = {'n':'南一', 'k':'康軒', 'h':'翰林'};
      if(type == 'idioms') {
        sql = `SELECT D,F where A=${colYear} and B=${colSemester} and C=${colLesson} limit 50`;		
      } else {
        sql = `SELECT E,F where A=${colYear} and B=${colSemester} and C="${pressCode}" and D=${colLesson} limit 50`;		
      }
    }
    return sql;
  }
  function getBankGameSheetName(id) {
    let sheetName = '';
    const match = id.match(/(idioms|words)(\d+)([nkh])(\d+)$/);
    if(match) {
      const type = match[1];
      const semester = match[2];
      const pressCode = match[3];
      const pressNames = {'n':'南一', 'k':'康軒', 'h':'翰林'};
      const year = semester.slice(0, -1);
      if(type == 'idioms') {
        sheetName = `${year}${pressNames[pressCode]}`;
      } else {
        sheetName = semester;
      }
    }
    return sheetName;
  }
  // 動作&#65306;開始玩
  function startBankGame() {
    const gameUrl = getSelectedGameUrl();
    const bankGameId = gameUrl.split('?id=')[1];

    // 關閉選單
    closeBankModal();

    //const cfg = sheetAndTotalList[semester];

    const id = getBankRndSheetId(bankGameId);
    const sql = getBankGameSql(bankGameId);
    const sheetName = getBankGameSheetName(bankGameId);

    initGame(id, null, sheetName, sql);

  }
  var sheetAndTotalList = {
    '1151':{
      caption: '115學年度上學期',
      id: '1CRcoZ2X6uV-bzSOloYZWYykHlScVCedD8DRypUEdoU4', //字詞解釋@gsyan888
      total:[[7,12,12,12,12,12], [6,12,12,12,12,12], [7,12,12,12,12,12]] //N,K,H
    },
    '1141':{
      caption: '114學年度上學期',
      id: '',
      total:[[7,12,12,12,12,12], [6,12,12,12,12,12], [7,12,12,12,12,12]] //N,K,H
    },
    '1142':{
      caption: '114學年度下學期',
      id: '',
      total:[[12,12,12,12,12,9], [12,12,12,12,12,9], [12,12,12,12,12,9]] //N,K,H
    },  
  };

  function getBankRndSheetId(bankGameId) {
    //const semester = document.getElementById('bank-semester').value;
    //const type = document.getElementById('bank-type').value;
    const match = bankGameId.match(/(idioms|words)(\d+)([nkh])(\d+)$/);
    if(!match) return;

    const type = match[1];
    const semester = match[2];
    if(type == 'words') {
      return sheetAndTotalList[semester]['id'];
    }
    //idioms
    const idList = ['1E7mpaQJ4GJpeH5pNq4m9bmg-wuJQL5TxIQT0Vmi3jfQ', '16c6QR6_cpIaO7p4vrnNDJmrW7bO94DPnmVn20ZNoiNo', '1Bhj5ehe4SEmrQZr3L8fh628Ca8kwkrZdnHIVeNUtKrU', '1FnlghnX1H9weXlYPDmFBgan8GGjPcgp39PMv9dncyQ4']; //2009,2011,2013,ming
    const t = new Date().getTime(); // 獲取當前時間的毫秒數
    const rndIndex = (t + Math.floor(Math.random() * 1000)) % idList.length;
    console.log(`data from ${2009+rndIndex*2} ...`);
    return idList[rndIndex];
  }
  function updateSemesterOptions(e) {
    const semester = document.getElementById('bank-semester');
    const press = document.getElementById('bank-press');
    const grade = document.getElementById('bank-grade');
    const type = document.getElementById('bank-type');
    if(typeof(e) == 'undefined') {
      type.addEventListener('change', updateSemesterOptions);
      semester.addEventListener('change', updateLessonOptions);
      press.addEventListener('change', updateLessonOptions);
      grade.addEventListener('change', updateLessonOptions);
    }
    let html = '';
    let selected = '';
    for(let value of Object.keys(sheetAndTotalList).sort((a,b)=>{return Number(b)-Number(a);})) {
      const cfg = sheetAndTotalList[value];
      if(type.value == 'idioms' || (type.value == 'words' && cfg['id'])) {
        html += `<option value="${value}">${cfg['caption']}</option>`;
      }
    }
    semester.innerHTML = html;
    press.children[0].selected = true;
    grade.children[0].selected = true;
    updateLessonOptions();
  }  
  function updateLessonOptions(e) {
    const semester = document.getElementById('bank-semester');
    const press = document.getElementById('bank-press');
    const grade = document.getElementById('bank-grade');
    const lesson = document.getElementById('bank-lesson');

    const cfg = sheetAndTotalList[semester.value];
    const pressIndex = ['南一', '康軒', '翰林'];
    const total = cfg.total[pressIndex.indexOf(press.value)][parseInt(grade.value)-1];
    const lessonSelected = parseInt(lesson.value);
    let html = '';
    let selected = '';
    for(let i=1; i<=total; i++) {
      if(lessonSelected <= total && i==lessonSelected) {
        selected = ' selected';
      } else {
        selected = '';
      }
      html += `<option value="${i}"${selected}>第 ${i} 課</option>`;
    }
    lesson.innerHTML = html;
  }
  updateSemesterOptions();


;

  function verifyStrokesDTW(state) {
    //const state = cardStates[cardIndex];
    //console.log(state);
    const w = state.canvas.width;
    const h = state.canvas.height;
    const scaleX = w / ORIGINAL_COORD_SIZE;
    const scaleY = h / ORIGINAL_COORD_SIZE;
    let dbData = strokesData[state.targetChar].filter((d,idx)=>!state.radicalParts.includes(idx+1));

    // DTW 容錯值&#65306;因為 DTW 是找最佳路徑&#65292;誤差通常會比 1對1 取樣小
    // 可以設在畫布寬度的 8% ~ 12% 左右
    const MAX_DTW_TOLERANCE = w * DTW_TOLERANCE_RATIO; //0.12; 

    // Prepare User Ink Data
    if (state.userStrokes.length > 0) {
      for(let idx in state.userStrokes) {		
        idx = Number(idx);
        let stroke = JSON.parse(JSON.stringify(state.userStrokes[idx]));
        const scaledPts = dbData[idx].map(p => ({ x: p.x * scaleX, y: p.y * scaleY }));
        const dbPts = generateHandwritingPoints(scaledPts, 12);
        stroke = stroke.map(({ time, ...rest }) => rest);
        //console.log(dbPts, stroke);

        // 執行比對
        /*
			const score = compareHandwriting(dbPts, stroke);
			console.log(`字跡差異分數: ${score}`);

			// 根據專案測試結果設定一個 Threshold&#65288;例如 5.0&#65289;
			const THRESHOLD = 5.0; 
			if (score < THRESHOLD) {
				console.log("字跡吻合&#65281;");
			} else {
				console.log("字跡不符&#65281;");
			}
			*/

        // 3. 使用 DTW 演算法計算玩家筆跡與展開後標準答案的誤差
        const distance = calculateDTWDistance(dbPts, stroke);

        if (distance > MAX_DTW_TOLERANCE) {
          console.log(`第 ${i + 1} 筆畫 DTW 誤差過大: ${Math.round(distance)} (容許值: ${MAX_DTW_TOLERANCE})`);				
          return false;
        } else {
          console.log(`字跡吻合! ${Math.round(distance)} (容許值: ${MAX_DTW_TOLERANCE})`);
        }

        console.log('--------------------');
      }
      return true;
    }
    return false;
  }	

  //-----------------------------Germini Pro version DTW
  /**
 * 計算兩組二維點陣列的 DTW (Dynamic Time Warping) 距離
 * 適用於長度不同&#12289;速度不均勻的手寫軌跡比對
 */
  function calculateDTWDistance(strokeA, strokeB) {
    const n = strokeA.length;
    const m = strokeB.length;

    // 防呆&#65306;如果有空筆畫
    if (n === 0 || m === 0) return Infinity;

    // 建立 (n+1) x (m+1) 的 DP 矩陣
    const dtw = Array(n + 1).fill(null).map(() => Array(m + 1).fill(Infinity));
    dtw[0][0] = 0;

    // 動態規劃尋找最小成本路徑
    for (let i = 1; i <= n; i++) {
      for (let j = 1; j <= m; j++) {
        // 計算兩點之間的歐幾里得距離 (Euclidean distance)
        const cost = Math.hypot(strokeA[i - 1].x - strokeB[j - 1].x, strokeA[i - 1].y - strokeB[j - 1].y);

        dtw[i][j] = cost + Math.min(
          dtw[i - 1][j],    // Insertion (刪除/插入)
          dtw[i][j - 1],    // Deletion
          dtw[i - 1][j - 1] // Match (對齊)
        );
      }
    }

    // 回傳正規化後的平均誤差距離 (除以路徑最大長度)
    return dtw[n][m] / Math.max(n, m);
  }

  /**
 * 本地端筆跡驗證 (進階 DTW 版本)
 */
  function verifyLocalHandwritingDTW(state) {
    const userStrokes = state.userStrokes;
    const targetKeyPoints = strokesData[state.targetChar]; // 這裡取到的是關鍵點

    if (!targetKeyPoints) {
      console.error(`找不到目標字&#12300;${state.targetChar}&#12301;的筆畫資料`);
      return false;
    }

    if (userStrokes.length !== targetKeyPoints.length) {
      console.log(`筆畫數錯誤: 玩家 ${userStrokes.length} 畫, 標準 ${targetKeyPoints.length} 畫`);
      return false;
    }

    const w = state.canvas.width;
    const h = state.canvas.height;
    const scaleX = w / ORIGINAL_COORD_SIZE;
    const scaleY = h / ORIGINAL_COORD_SIZE;

    // DTW 容錯值&#65306;因為 DTW 是找最佳路徑&#65292;誤差通常會比 1對1 取樣小
    // 可以設在畫布寬度的 8% ~ 12% 左右
    const MAX_DTW_TOLERANCE = w * DTW_TOLERANCE_RATIO; //0.12; 

    for (let i = 0; i < targetKeyPoints.length; i++) {
      // 1. 將標準解答的&#12300;關鍵點&#12301;縮放
      const scaledKeyPoints = targetKeyPoints[i].map(p => ({
        x: p.x * scaleX,
        y: p.y * scaleY
      }));

      // 2. 透過 generateHandwritingPoints 展開成&#12300;平滑的完整路徑點&#12301;
      // 假設第二個參數 12 是您原本用的密度或平滑度參數
      const targetDensePoints = generateHandwritingPoints(scaledKeyPoints, 12);
      const userPoints = userStrokes[i];

      // 3. 使用 DTW 演算法計算玩家筆跡與展開後標準答案的誤差
      const distance = calculateDTWDistance(userPoints, targetDensePoints);

      if (distance > MAX_DTW_TOLERANCE) {
        console.log(`第 ${i + 1} 筆畫 DTW 誤差過大: ${Math.round(distance)} (容許值: ${MAX_DTW_TOLERANCE})`);
        return false;
      }
    }

    return true; // 所有筆畫皆通過 DTW 驗證
  }

  function setViewport() {
    //<meta name="viewport" content="initial-scale=1.0,minimum-scale=1,maximum-scale=1.0,user-scalable=no, viewport-fit=cover">
    var viewport = document.querySelector("meta[name=viewport]");
    if(typeof(viewport)=='undefined' || viewport==null) {
      viewport = document.createElement('meta');
      viewport.name = 'viewport';
      document.getElementsByTagName('head').item(0).appendChild(viewport);
    }

    var content = 'width=device-width, initial-scale=1.0,minimum-scale=1,' +
        'maximum-scale=1.0,user-scalable=no, viewport-fit=cover';
    if ((/android/i).test(navigator.userAgent)) {
      content += ',target-densityDpi=device-dpi';
    }
    viewport.content = content;
  }
  function set__scale(s){
    for(var i=2; i<=30; i++) {
      try{document.querySelector('#aswift_'+i).parentElement.parentElement.style.scale= s;}catch(e){}
    }
  }
  function start() {
    //setMetaReferrer();
    //setViewport();
    //addListeners();
    document.getElementById('myOuterWrapper').classList.remove('hidden');

    const urlParams = new URLSearchParams(window.location.search);
    const hasBuilder = urlParams.has('builder');
    const hasBank = urlParams.has('bank');
    if(hasBuilder) {
      openBuilder();
    } else if(hasBank) {
      openBankModal();
    } else {
      initGame();
    }
  }
  setViewport();
  if(/(字詞|解謎)/i.test(document.title)) {  
    try{document.querySelector('#gameLogo').classList.add('gameLogo');}catch(err){}
    updateLoadingProgress('載入中', false);
    setTimeout(function() {
      try{document.querySelector('#gameLogo').classList.remove('gameLogo');}catch(err){}
      updateLoadingProgress('OK', true);
      start();
    }, window.location.href.indexOf('file:')>=0?500:6000);
	
	/* ===== 在畫面按下即進行音效的初始程序, 才能在行動載具正常播放 ===== */
    document.addEventListener('touchstart', audioInitHandler);
    document.addEventListener('mousedown', audioInitHandler);
  }
