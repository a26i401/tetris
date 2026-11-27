const SATRT_BTN_ID = "start-btn"
const PAUSE_BTN_ID = "pause-btn"
const MAIN_CANVAS_ID = "main-canvas"
const NEXT_CANVAS_ID = "next-canvas"
const GAME_SPEED = 500;
const BLOCK_SIZE = 32;
const COLS_COUNT = 10;
const ROWS_COUNT = 20;
const SCREEN_WIDTH = COLS_COUNT * BLOCK_SIZE;
const SCREEN_HEIGHT = ROWS_COUNT * BLOCK_SIZE;
const NEXT_AREA_SIZE = 160;
const BLOCK_SOURCES = [
    "images/block-0.png",
    "images/block-1.png",
    "images/block-2.png",
    "images/block-3.png",
    "images/block-4.png",
    "images/block-5.png",
    "images/block-6.png"
]

const RANKING_KEY = "tetris_scores";

function saveRankingScore(newScore){
    let scores = JSON.parse(localStorage.getItem(RANKING_KEY)) || [];

    scores.push(newScore);
    scores.sort((a, b) => b - a);
    scores = scores.slice(0, 5);

    localStorage.setItem(RANKING_KEY, JSON.stringify(scores));
}

function renderRanking(){
    const listEl = document.getElementById("ranking-list");
    if(!listEl) return;

    const scores = JSON.parse(localStorage.getItem(RANKING_KEY)) || [];
    listEl.innerHTML = "";

    scores.forEach((score, index) => {
        const li = document.createElement("li");
        li.textContent = `${index + 1}位:${score}点`;
        listEl.appendChild(li);
    });
}

function fitScreen(){
    const container = document.getElementById("container");
    if(!container) return;

    const baseWidth = 700;
    const baseHeight = 646;
    const padding = 20;
    
    const scaleX = (window.innerWidth - padding) / baseWidth;
    const scaleY = (window.innerHeight - padding) / baseHeight;
    const scale = Math.min(scaleX, scaleY, 1);

    container.style.transform = `scale(${scale})`;

}
window.addEventListener("resize", fitScreen);

window.onload = function(){
    fitScreen();
    Asset.init(() => {
        let game = new Game()
        document.getElementById(SATRT_BTN_ID).onclick = function(){
            game.start();
            this.blur(); // ボタンのフォーカスを外す
        }

        document.getElementById("retry-btn").onclick = function(){
            const gameoverScreen = document.getElementById("gameover-screen");
            if(gameoverScreen){
                gameoverScreen.style.opacity = "0";
                setTimeout(() => {
                    gameoverScreen.style.display = "none";
                }, 400);
            }
            game.start();
            this.blur();
        }
    document.getElementById("title-btn").onclick = function(){
            const gameoverScreen = document.getElementById("gameover-screen");
            if(gameoverScreen){
                gameoverScreen.style.opacity = "0";
                setTimeout(() => {
                    gameoverScreen.style.display = "none";
                }, 400);
            }

            const startScreen = document.getElementById("start-screen");
            if(startScreen){
                startScreen.style.display = "flex";
                setTimeout(() => {
                    startScreen.style.opacity = "1";
                }, 10);
            }
            this.blur();
        }
    })
}

// 素材を管理するクラス 
class Asset{
    static blockImages = []

    static init(callback){
        let loadCnt = 0
        for(let i = 0; i <= 6; i++){
            let img = new Image();
            img.src = BLOCK_SOURCES[i];
            img.onload = function(){
                loadCnt++
                Asset.blockImages.push(img)

                if(loadCnt >= BLOCK_SOURCES.length && callback){
                    callback()
                }
            }
        }
    }
}

class Game{
    constructor(){
        this.point = 0;
        this.startTime = null;
        this.isPaused = false;
        this.initMainCanvas()
        this.initNextCanvas()
    }

    // メインキャンバスの初期化
    initMainCanvas(){
        this.mainCanvas = document.getElementById(MAIN_CANVAS_ID);
        this.mainCtx = this.mainCanvas.getContext("2d");
        this.mainCanvas.width = SCREEN_WIDTH;
        this.mainCanvas.height = SCREEN_HEIGHT;
        this.mainCanvas.style.border = "3px solid #00d0f5";
    } 

    // ネクストキャンバスの初期化
    initNextCanvas(){
        this.nextCanvas = document.getElementById(NEXT_CANVAS_ID);
        this.nextCtx = this.nextCanvas.getContext("2d");
        this.nextCanvas.width = NEXT_AREA_SIZE
        this.nextCanvas.height = NEXT_AREA_SIZE;
        this.nextCanvas.style.border = "4px solid #00c4f5";
    }

    // ゲームの開始処理（STARTボタンクリック時）
    start(){
        //スタート画面をフェードアウトして非表示にする
        const startScreen = document.getElementById("start-screen");
        if(startScreen){
            startScreen.style.opacity = "0";
            setTimeout(() =>{
                startScreen.style.display = "none";
            }, 400);
        }

        this.point = 0;
        this.startTime = new Date();
        this.isPaused = false;

        document.getElementById("msg1").style.display = "block";
        document.getElementById("msgx2").style.display = "block";
        document.getElementById("pause-btn").style.display = "block";
        document.getElementById("pause-btn").textContent = "PAUSE";

        // フィールドとミノの初期化
        this.field = new Field()

        // 最初のミノを読み込み
        this.popMino()

        // 初回描画
        this.drawAll() 

        // 落下処理
        clearInterval(this.timer)
        this.timer = setInterval(() => this.dropMino(), GAME_SPEED);

        // キーボード・一時停止イベントの登録
        this.setKeyEvent()
        this.setPauseEvent()
        this.setTouchEvent()
    }

    // 一時停止ボタンが押された時の処理
    setPauseEvent(){
        document.getElementById(PAUSE_BTN_ID).onclick = () => {
            if(!this.isPaused){
                // 一時停止する
                this.isPaused = true;
                clearInterval(this.timer);
                document.getElementById(PAUSE_BTN_ID).textContent = "RESUME";
            }else{
                // ゲームを再開
                this.isPaused = false;
                this.timer = setInterval(() => this.dropMino(), GAME_SPEED);
                document.getElementById(PAUSE_BTN_ID).textContent = "PAUSE";
                document.getElementById(PAUSE_BTN_ID).blur();
            }
        }
    }

    // 新しいミノを読み込む
    popMino(){
        this.mino = this.nextMino ?? new Mino()
        this.mino.spawn()
        this.nextMino = new Mino()

        // ゲームオーバー判定
        if(!this.valid(0, 1)){
            this.drawAll()
            clearInterval(this.timer)
            
            document.getElementById("final-score").textContent = "SCORE" + this.point;
            const currentTimeText = document.getElementById("msgx2").textContent;
            document.getElementById("final-time").textContent = currentTimeText;

            //newScoreを保存
           saveRankingScore(this.point);
           renderRanking();

            const gameoverScreen = document.getElementById("gameover-screen");
            if(gameoverScreen){
                gameoverScreen.style.display = "flex";
                setTimeout(() => {
                    gameoverScreen.style.opacity = "1";

                },10);
            }
        }
    }

    // 画面の描画
    drawAll(){
        this.mainCtx.clearRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT)
        this.nextCtx.clearRect(0, 0, NEXT_AREA_SIZE, NEXT_AREA_SIZE)

        // 落下済みのミノを描画
        this.field.drawFixedBlocks(this.mainCtx)

        // 次のミノと現在のミノを描画
        this.nextMino.drawNext(this.nextCtx)
        this.mino.draw(this.mainCtx)

        // ポイント表示の更新
        document.getElementById("msg1").textContent = "POINT:" + this.point;

        // 経過時間の更新
        if(this.startTime) {
            var now = new Date();
            var elapsed = Math.floor((now.getTime() - this.startTime.getTime()) / 1000);
            var minutes = Math.floor(elapsed / 60);
            var seconds = elapsed % 60;

            var fmtMin = String(minutes).padStart(2, '0');
            var fmtSec = String(seconds).padStart(2, '0');

            var msgx2 = document.getElementById("msgx2");
            if(msgx2){
                msgx2.textContent = "TIME:" + fmtMin + ":" + fmtSec;
            }
        }
    }

    // ミノの落下処理
    dropMino(){
        if(this.isPaused) return;

        if(this.valid(0, 1)) {
            this.mino.y++;
        } else {
            // Minoを固定する（座標変換してFieldに渡す）
            this.mino.blocks.forEach( e => {
                e.x += this.mino.x
                e.y += this.mino.y
            })
            this.field.blocks = this.field.blocks.concat(this.mino.blocks)
            
            // ラインをチェックして消去し、獲得したポイントを加算する
            this.point += this.field.checkLine();

            this.popMino()
        }
        this.drawAll();
    }
    
    // 次の移動が可能かチェック
    valid(moveX, moveY, rot=0){
        let newBlocks = this.mino.getNewBlocks(moveX, moveY, rot)
        return newBlocks.every(block => {
            return (
                block.x >= 0 &&
                block.y >= -1 &&
                block.x < COLS_COUNT &&
                block.y < ROWS_COUNT &&
                !this.field.has(block.x, block.y)
            )
        })
    }

    // キーボードイベント
    setKeyEvent(){
        document.onkeydown = function(e){
            if(this.isPaused) return;

            switch(e.keyCode){
                case 37: // 左
                    if( this.valid(-1, 0)) this.mino.x--;
                    break;
                case 39: // 右
                    if( this.valid(1, 0)) this.mino.x++;
                    break;
                case 40: // 下
                    if( this.valid(0, 1) ) this.mino.y++;
                    break;
                case 32: // スペース
                    if( this.valid(0, 0, 1)) this.mino.rotate();
                    break;
            }
            this.drawAll();
        }.bind(this)
    }

//タッチ・ボタンイベント
setTouchEvent(){
    const moveAction = (dx,dy) => {
        if(this.isPaused) return;
        if(this.valid(dx,dy)) {
            this.mino.x += dx;
            this.mino.y += dy;
            this.drawAll();
        }
    };

    const rotateAction = () => {
        if(this.isPaused) return;
        if(this.valid(0, 0, 1)){
            this.mino.rotate();
            this.drawAll();
        }
    };

    const bindHoldButton = (btn, dx, dy) => {
        if(!btn) return;
        let holdTimer = null;
        let repeatTimer = null;

        const stopHold = () => {
            clearTimeout(holdTimer);
            clearInterval(repeatTimer);
            holdTimer = null;
            repeatTimer = null;
        };

        btn.addEventListener("touchstart", (e) => {
            e.preventDefault();
            stopHold();
            moveAction(dx, dy);
            holdTimer = setTimeout(() => {
                repeatTimer = setInterval(() => {
                    moveAction(dx, dy);
                }, 90);
            }, 220);
        }, {passive: false});

        btn.addEventListener("touchend", stopHold);
        btn.addEventListener("touchcancel", stopHold);
    };

    bindHoldButton(document.getElementById("btn-left"), -1, 0);
    bindHoldButton(document.getElementById("btn-right"), 1, 0);
    bindHoldButton(document.getElementById("btn-down"), 0, 1);

    const rotateBtn = document.getElementById("btn-rotate");
    if(rotateBtn){
        rotateBtn.addEventListener("touchstart", (e) => {
            e.preventDefault();
            rotateAction();
        }, {passive: false});
    }
}
}

    if(rightBtn){
        rightBtn.addEventListener("touchstart",(e) => {
            e.preventDefault();
            moveAction(1,0);
        },{passive: false});
    }
    if(downBtn){
        downBtn.addEventListener("touchstart",(e) => {
            e.preventDefault();
            moveAction(0,1);
        },{passive: false});
    }
    if(rotateBtn){
        rotateBtn.addEventListener("touchstart",(e) => {
            e.preventDefault();
            rotateAction();
        },{passive: false});
    }
    if(this.mainCanvas){
        this.mainCanvas.addEventListener("touchstart",(e) => {
            e.preventDefault();
            rotateAction();
        },{passive: false});
    }
}
}

class Block{
    constructor(x, y, type){
        this.x = x
        this.y = y
        if(type >= 0) this.setType(type)
    }

    setType(type){
        this.type = type
        this.image = Asset.blockImages[type]
    }

    draw(offsetX = 0, offsetY = 0, ctx){
        let drawX = this.x + offsetX
        let drawY = this.y + offsetY

        if(drawX >= 0 && drawX < COLS_COUNT &&
           drawY >= 0 && drawY < ROWS_COUNT){
            ctx.drawImage(
                this.image, 
                drawX * BLOCK_SIZE, 
                drawY * BLOCK_SIZE,
                BLOCK_SIZE, 
                BLOCK_SIZE
            )
        }
    }

    drawNext(ctx){
        let offsetX = 0
        let offsetY = 0
        switch(this.type){
            case 0:
                offsetX = 0.5
                offsetY = 0
                break;
            case 1:
                offsetX = 0.5
                offsetY = 0.5
                break;
            default:
                offsetX = 1
                offsetY = 0.5
                break;
        }

        if(this.image) {
            ctx.drawImage(
                this.image, 
                (this.x + offsetX) * BLOCK_SIZE, 
                (this.y + offsetY) * BLOCK_SIZE,
                BLOCK_SIZE, 
                BLOCK_SIZE
            )
        }
    }
}

class Mino{
    constructor(){
        this.type = Math.floor(Math.random() * 7);
        this.initBlocks()
    }

    initBlocks(){
        let t = this.type
        switch(t){
            case 0: // I型
                this.blocks = [new Block(0,2,t),new Block(1,2,t),new Block(2,2,t),new Block(3,2,t)]
                break;
            case 1: // O型
                this.blocks = [new Block(1,1,t),new Block(2,1,t),new Block(1,2,t),new Block(2,2,t)]
                break;
            case 2: // T型
                this.blocks = [new Block(1,1,t),new Block(0,2,t),new Block(1,2,t),new Block(2,2,t)]
                break;
            case 3: // J型
                this.blocks = [new Block(1,1,t),new Block(0,2,t),new Block(1,2,t),new Block(2,2,t)]
                break;
            case 4: // L型
                this.blocks = [new Block(2,1,t),new Block(0,2,t),new Block(1,2,t),new Block(2,2,t)]
                break;
            case 5: // S型
                this.blocks = [new Block(1,1,t),new Block(2,1,t),new Block(0,2,t),new Block(1,2,t)]
                break;
            case 6: // Z型
                this.blocks = [new Block(0,1,t),new Block(1,1,t),new Block(1,2,t),new Block(2,2,t)]
                break;
        }
    }

    spawn(){
        this.x = COLS_COUNT/2 - 2
        this.y = -3
    }

    draw(ctx){
        this.blocks.forEach(block => {
            block.draw(this.x, this.y, ctx)
        })
    }

    drawNext(ctx){
        this.blocks.forEach(block => {
            block.drawNext(ctx)
        })
    }
    
    rotate(){
        this.blocks.forEach(block=>{
            let oldX = block.x
            block.x = block.y
            block.y = 3 - oldX
        })
    }

    getNewBlocks(moveX, moveY, rot){
        let newBlocks = this.blocks.map(block=>{
            return new Block(block.x, block.y)
        })
        newBlocks.forEach(block => {
            if(moveX || moveY){
                block.x += moveX
                block.y += moveY
            }

            if(rot){
                let oldX = block.x
                block.x = block.y
                block.y = 3 - oldX
            }

            block.x += this.x
            block.y += this.y
        })
        
        return newBlocks
    }
}

class Field{
    constructor(){
        this.blocks = []
    }

    drawFixedBlocks(ctx){
        this.blocks.forEach(block => block.draw(0, 0, ctx))
    }

    checkLine(){
        let pointx = 0;
        
        for(var r = 0; r < ROWS_COUNT; r++){
            var c = this.blocks.filter(block => block.y === r).length
            if(c === COLS_COUNT){
                this.blocks = this.blocks.filter(block => block.y !== r)
                this.blocks.filter(block => block.y < r).forEach(upper => upper.y++)
                pointx += 30;
            }
        }
        return pointx;
    }

    has(x, y){
        return this.blocks.some(block => block.x == x && block.y == y)
    }
}