import { Component, OnInit, Inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService, LabbcatService, Task } from 'labbcat-common';
import { Annotation, Anchor, MediaFile } from 'labbcat-common';

@Component({
  selector: 'app-transcript',
  templateUrl: './transcript.component.html',
  styleUrl: './transcript.component.css'
})
export class TranscriptComponent {
    baseUrl : string;
    imagesLocation : string;
    id : string;
    loading = true;
    transcript : any;

    anchors : { [key: string] : Anchor };
    annotations : { [key: string] : Annotation };
    participants : Annotation[];
    utterances : Annotation[];
    words : Annotation[];
    temporalBlocks : { consecutive : boolean, utterances : Annotation[] }[];

    availableMedia: MediaFile[];
    media : { [key: string] : { [key: string] : MediaFile[] } }; // type->trackSuffix->file
    selectableMediaCount = 0;
    
    threadId : string;
    matchTokens = {} as { [key: string] : number };

    constructor(
        private labbcatService : LabbcatService,
        private messageService : MessageService,
        private route : ActivatedRoute,
        private router : Router,
        @Inject('environment') private environment
    ) {
        this.imagesLocation = this.environment.imagesLocation;
        this.playingId = [];
        this.previousPlayingId = [];
    }
    
    ngOnInit() : void {        
        this.route.queryParams.subscribe((params) => {
            this.id = params["id"];
            this.threadId = params["threadId"];
            this.readTranscript().then(()=>{ // some have to wait until transcript is loaded
                this.loadThread();
                this.readAvailableMedia().then((file)=> {
                    if (!this.selectedMedia) {
                        this.selectedMedia = file;
                    } else { // there is already a media file selected
                        // ensure media play elements are re-created
                        this.selectedMedia = null;
                        window.setTimeout(()=>{
                            this.selectedMedia = file;
                        }, 200);
                    }
                });
                    
            }); // transcript read
        }); // subscribed to queryParams
        this.route.fragment.subscribe((hash) => {
            this.highlight(window.location.hash.substring(1));
        });
    }
    
    readTranscript() : Promise<void> {
        const structuralLayerIds = [
            "corpus",
            "episode",
            "participant",
            "main_participant",
            "turn",
            "utterance",
            "transcript_language",
            // getTranscript is *a lot* faster if words aren't loaded, so
            // load words in pages later instead of here: "word",
            // unofficial layers:
            "previous-transcript", "next-transcript", // link to neighbors
            "audio_prompt"
        ];
        return new Promise((resolve, reject) => {
            this.loading = true;
            this.labbcatService.labbcat.getTranscript(
                this.id, structuralLayerIds,
                (transcript, errors, messages) => {
                    this.loading = false;
                    if (errors) errors.forEach(m => this.messageService.error(m));
                    if (messages) messages.forEach(m => this.messageService.info(m));
                    if (!transcript) {
                        console.error("Invalid transcript ID");
                        this.messageService.error("Invalid transcript ID"); // TODO i18n
                        reject();
                    } else { // valid transcript
                        this.transcript = this.labbcatService.annotationGraph(transcript);
                        // id might have been ag_id or something else non-canonical, correct it:
                        this.id = this.transcript.id;
                        
                        this.labbcatService.labbcat.getLayer(
                            "word", (layer, errors, messages) => {
                                this.transcript.schema.layers["word"] = layer;
                                layer.parent = this.transcript.schema.layers[layer.parentId];
                                
                                this.parseTranscript();
                                resolve();
                            });
                    } // valid transcript
                });
        });
    }
    
    parseTranscript() : void {
        
        // index anchors
        this.anchors = {};
        for (let id in this.transcript.anchors) {
            const anchor = this.transcript.anchors[id] as Anchor;
            anchor.id = id; // ensure ID is set
            this.anchors[id] = anchor;
        }
        
        // parse transcript structure
        this.annotations = {};
        this.participants = [];
        this.utterances = [];
        this.words = null;  // signal that words are coming but not here yet
        // for each participant
        for (let participant of this.transcript.all("participant")) {
            this.annotations[participant.id] = participant as Annotation;
            this.participants.push(participant as Annotation);
            // for each turn
            for (let turn of participant.all("turn")) {
                // for each utterance
                for (let utterance of turn.all("utterance")) {
                    this.annotations[utterance.id] = utterance as Annotation;
                    this.utterances.push(utterance as Annotation);
                    // we're going to link words to utterances
                    utterance["word"] = [];
                } // next utterance
            } // next turn
        } // next participant
        
        // now sort utterances by start offset, across participants
        this.utterances.sort((a,b) => a.start.offset - b.start.offset);

        // now divide utterances into 'temporal blocks'
        this.temporalBlocks = [];

        // a temporal block is a list of utterances
        // usually a block is (speaker) turn, so the utterances in it are consecutive
        // but a block may contain a list of utterances by different speakers,
        // in which case the block represents simultaneous speech
        if (this.utterances.length > 0) {
            let currentTurnId = this.utterances[0].parentId;
            let currentBlock = { consecutive : true, utterances : [] };
            let lastUtterance = null;
            
            for (let u in this.utterances) {
                let newBlock = false;
                let consecutive = true; // as opposed to simultaneous
                const utterance = this.utterances[u];
                if (utterance.parentId != currentTurnId) { // turn change
                    newBlock = true;
                }
                const nextUtterance = this.utterances[parseInt(u)+1]; // why is parseInt required?
                if (nextUtterance // the next utterance is during this one
                    && nextUtterance.start.offset < utterance.end.offset) {
                    newBlock = true;
                    consecutive = false;
                }
                // but if this is during the last utterance
                if (lastUtterance && utterance.start.offset < lastUtterance.end.offset
                    // and we it's  not a participant we've already seen
                    && !currentBlock.utterances.find(u=>u.label == utterance.label)) {
                    // this is a simultaneous speech block, so don't start a new one
                    newBlock = false;
                    currentTurnId = "";
                }
                if (newBlock) {
                    currentTurnId = utterance.parentId;
                    if (currentBlock.utterances.length) { // add last block
                        this.temporalBlocks.push(currentBlock);
                    }
                    currentBlock = { consecutive : consecutive, utterances : [] };
                }
                currentBlock.utterances.push(utterance);
                
                lastUtterance = utterance;
            } // next utterance
            if (currentBlock.utterances.length) { // add last block
                this.temporalBlocks.push(currentBlock);
            }
        } // there are utterances
        
        this.showMediaPrompt();
        
        // instead of distributing all words now: this.distributeWords(words);
        // ...paginate loading of words, so that the top of the transcript is almost
        // immediately visible, even if the transcript is long
        this.loadWordsIncrementally(0).then(()=>{
            if (window.location.hash // there's a hash and it' not already centred
                && this.highlitId != window.location.hash.substring(1)) {
                window.setTimeout(()=>{ // give time for the page to render
                    this.highlight(window.location.hash.substring(1));
                }, 500);
            }
        });           
    }
    
    /** Load the given (zero-based) page of words.
     * The promise is resolved once annotations and anchors on the given page and all 
     * subsequent pages have been added to the annotation graph. */
    loadWordsIncrementally(page: number) : Promise<string> {
        return new Promise((resolve, reject) => {
            // const layer = this.schema.layers["word"];
            // this.transcript.schema.layers["word"] = layer;
            // layer.parent = this.transcript.schema.layers[layer.parentId];
            
            // load annotations
            this.loading = true;
            this.labbcatService.labbcat.getAnnotations(
                this.transcript.id, "word", 500, page, (annotations, errors, messages) => {
                    this.loading = false;                    
                    if (annotations.length) {
                        // add the annotations to the graph
                        const words : Annotation[] = [];
                        for (let a of annotations) {
                            // add anchors first
                            if (a.start && !this.transcript.anchors[a.startId]) {
                                const start = new this.labbcatService.ag.Anchor(
                                    a.start.offset, this.transcript);
                                Object.assign(start, a.start);
                                this.transcript.addAnchor(start);
                            }
                            if (a.end && !this.transcript.anchors[a.endId]) {
                                const end = new this.labbcatService.ag.Anchor(
                                    a.end.offset, this.transcript);
                                Object.assign(end, a.end);
                                this.transcript.addAnchor(end);
                            }
                            // now create/add annotation
                            const annotation = new this.labbcatService.ag.Annotation(
                                "word", a.label, this.transcript, a.startId, a.endId,
                                a.id, a.parentId);
                            this.transcript.addAnnotation(annotation);
                            words.push(annotation);
                        }
                        
                        // show these words immediately
                        this.distributeWords(words);
                        
                        // next page
                        this.loadWordsIncrementally(page + 1).then(()=>{
                            resolve(`${page}:word`);
                        });
                    } else { // there were no more annotations
                        resolve(`${page}:word`);
                    }
                });
        });
    }
    
    distributeWords(words: Annotation[]): void {
        if (!this.words) this.words = [];
        
        // for each word
        for (let word of words) {
            this.annotations[word.id] = word as Annotation;                    
            this.words.push(word as Annotation);
            
            const turn = this.transcript.annotations[word.parentId] as Annotation;
            if (!turn) {
                console.log(`word  ${word.id} (${word.label}) - turn not found: ${word.parentId}`);
                continue;
            }
            const utterances = turn.all("utterance") as Annotation[];
            let u = 0;
            // add to the current utterance
            // if the words starts after utterance u ends, increment
            while (utterances[u].end && utterances[u].end.offset // (tolerate nulls)
                && word.start.offset >= utterances[u].end.offset
                && u < utterances.length-1) {
                u++;
            }
            utterances[u]["word"].push(word);
            
            // is this the word targeted by the URL hash?
            if (window.location.hash && window.location.hash.substring(1) == word.id) {
                window.setTimeout(()=>{ // give time for the page to render
                    this.highlight(window.location.hash.substring(1));
                }, 500);
            }
            
        } // next word
    } // distributeWords
    /** Show the media prompt if there is one (e.g. 'Insert CD 99' for local media) */
    showMediaPrompt() {
        if (this.transcript.first("audio_prompt")) {
            this.messageService.info(this.transcript.first("audio_prompt").label);
        }
    }
    /** Play a selected utterance */
    playSpan(annotation: Annotation): void {
        if (!annotation || !annotation.anchored()) return;
        // is there a player yet?
        if (!this.player || this.player != document.getElementById(this.player.id)) { // no player
            const audios = document.getElementsByTagName('audio');
            if (audios.length > 0) {
                this.player = audios.item(0);
            } else { // no audio elements
                const videos = document.getElementsByTagName('video');
                if (videos.length > 0) {
                    this.player = videos.item(0);
                }
            }
        }
        if (this.player) {
            // set time of all first
            const audios = document.getElementsByTagName('audio');
            const videos = document.getElementsByTagName('video');
            for (let p = 0; p < audios.length; p++) {
                audios.item(p).currentTime = annotation.start.offset;
            }
            for (let p = 0; p < videos.length; p++) {
                videos.item(p).currentTime = annotation.start.offset;
            }
            // then play all
            for (let p = 0; p < audios.length; p++) {
                audios.item(p).play();
            }
            for (let p = 0; p < videos.length; p++) {
                videos.item(p).play();
            }
            // then stop after the end time
            this.stopAfter = annotation.end.offset;
        }
    }
    
    /** Highlight the annotation with the given ID */
    highlitId: string;
    highlight(id: string): void {
        this.highlitId = id;
        try {
            document.getElementById(id).scrollIntoView({
                behavior: "smooth",
                block: "center"
            });
        } catch (x) {}
    }
    
    canSelectMultipleVisualizations = false;
    multipleVisualizationsTimer = null;
    visibleVideoCount = 0;
    visibleAudioCount = 0;
    selectedMedia: MediaFile;
    
    playingId : string[]; // IDs of currently playing utterances
    previousPlayingId : string[]; // keep a buffer of old IDs, so we can fade them out
    player: HTMLMediaElement;
    stopAfter : number; // stop time for playing a selection
    /** Event handler for when the time of a media player is updated */
    mediaTimeUpdate(event: Event): void {
        // only pay attention to the main player
        if (this.player == event.target) {
            // safari: player.controller.currentTime
            
            // identify utterance(s) that is/are currently playing
            const lastPlayingId = this.playingId || [];
            const newPlayingId = (this.transcript.annotationsAt(
                this.player.currentTime, "utterance")||[])
                                     .map(annotation=>annotation.id);
            // fade in IDs that are now playing
            this.playingId = newPlayingId;            
            // fade out the IDs that are no longer playing
            this.previousPlayingId = lastPlayingId.filter(id=>!this.playingId.includes(id));
            if (this.playingId.length) {
                document.getElementById(this.playingId[0]).scrollIntoView({
                    behavior: "smooth",
                    block: "center"
                });
            }
            
            const audios = document.getElementsByTagName('audio');
            const videos = document.getElementsByTagName('video');
            if (this.stopAfter && this.stopAfter <= this.player.currentTime
                // try to pre-empt the stop time, so it doesn't play into the next utterance:
                + 0.3) {
                // arrived at stop time
                this.stopAfter = null;
                // stop all media
                for (let p = 0; p < audios.length; p++) {
                    audios.item(p).pause();
                } // next player
                for (let p = 0; p < videos.length; p++) {
                    videos.item(p).pause();
                } // next player
            } else { // haven't reached stop time
                // keep all other media elements synchronized
                for (let p = 0; p < audios.length; p++) {
                    const player = audios.item(p);
                    if (player != this.player) {
                        player.currentTime = this.player.currentTime;
                    }
                } // next player
                for (let p = 0; p < videos.length; p++) {
                    const player = videos.item(p);
                    if (player != this.player) {
                        player.currentTime = this.player.currentTime;
                    }
                } // next player
            } // haven't reached stop time
        }
    }
    /** Event handler for when a media player is paused */
    mediaPause(event: Event): void {
        // only pay attention to the main player
        if (this.player == event.target) {
            // tell all other media elements to play
            const audios = document.getElementsByTagName('audio');
            for (let p = 0; p < audios.length; p++) {
                const player = audios.item(p);
                if (player != this.player) {
                    player.pause();
                }
            } // next player
            const videos = document.getElementsByTagName('video');
            for (let p = 0; p < videos.length; p++) {
                const player = videos.item(p);
                if (player != this.player) {
                    player.pause();
                }
            } // next player
            this.previousPlayingId = this.playingId;
            this.playingId = [];
        } // main player event
    }
    /** Event handler for when a media player starts playing */
    mediaPlay(event: Event): void {
        const player = event.target as HTMLMediaElement;
        if (!this.player || this.player != document.getElementById(this.player.id)) {
            this.player = player;
            // if it's a video, it may have been previosly muted
            this.player.muted = false;
        }
        // only pay attention to the main player
        if (this.player == event.target) {
            // tell all other media elements to play
            const audios = document.getElementsByTagName('audio');
            for (let p = 0; p < audios.length; p++) {
                const player = audios.item(p);
                if (player != this.player) {
                    player.play();
                    player.removeAttribute("controls");
                }
            } // next player
            const videos = document.getElementsByTagName('video');
            for (let p = 0; p < videos.length; p++) {
                const player = videos.item(p);
                // mute videos if there is audio
                player.muted = audios.length > 0
                // and all but the first video
                    || p > 0;
                if (player != this.player) {
                    player.play();
                    player.removeAttribute("controls");
                }
            } // next player
        } // main player event
    }
    /** Event handler for when a media player encounters an error */
    mediaError(event: Event): void {
        const player = event.target as HTMLMediaElement;
        this.messageService.error(`Media error: ${player.id} - ${player.error.code}:${player.error.message}`);
    }
    readAvailableMedia() : Promise<MediaFile> {
        return new Promise((resolve, reject) => {
            this.labbcatService.labbcat.getAvailableMedia(
                this.id, (mediaTracks, errors, messages) => {
                    if (errors) errors.forEach(m => this.messageService.error(m));
                    if (messages) messages.forEach(m => this.messageService.info(m));
                    this.availableMedia = mediaTracks;
                    this.media = {};
                    for (let file of this.availableMedia) {
                        if (!this.media[file.type]) {
                            this.media[file.type] = {};
                        }
                        if (!this.media[file.type][file.trackSuffix]) {
                            this.media[file.type][file.trackSuffix] = [];
                        }
                        this.media[file.type][file.trackSuffix].push(file);
                    } // next file
                    // remove any tracks that have only generated content
                    for (let t in this.media) {
                        const mediaType = this.media[t];
                        for (let s in mediaType) {
                            const trackSuffix = mediaType[s];
                            if (!trackSuffix.find(file=>!file.generateFrom)) {
                                delete mediaType[s];
                            }
                        } // next media type
                    }
                    // how many media visualizations are possible?
                    this.selectableMediaCount = 0;
                    const mediaPeckingOrder = ["video", "audio", "image"];
                    for (let t of mediaPeckingOrder) {
                        if (this.media[t]) {
                            const mediaType = this.media[t];
                            for (let s in mediaType) {
                                this.selectableMediaCount++;
                                if (this.selectableMediaCount == 1) { // first media found
                                    // select it
                                    this.selectedMedia = mediaType[s][0];
                                    resolve(mediaType[s][0]);
                                    return;
                                }
                            } // next media type
                        } // has this type
                    } // next media type
                    resolve(null);
                });
        });
    }
    
    loadThread(): Promise<string[]> {
        return new Promise((resolve, reject) => {
            if (!this.threadId) {
                resolve(null);
            } else {
                this.labbcatService.labbcat.taskStatus(
                    this.threadId, (task, errors, messages) => {
                        if (errors) errors.forEach(m => this.messageService.error(m));
                        if (messages) messages.forEach(m => this.messageService.info(m));
                        if (task) {
                            setTimeout(()=>{
                                this.highlightSearchResults(0);
                            }, 500);
                        }
                        resolve(null);
                    }); // taskStatus
            } // there is a threadId
        }); // Promise
    }
    highlightSearchResults(pageNumber: number) : void {
        const transcriptId = this.transcript.id;
        this.labbcatService.labbcat.getMatches(
            this.threadId, 0, 100, pageNumber,
            (results, errors, messages) => {
                if (!results) return;
                for (let match of results.matches) {                    
                    if (match.Transcript == transcriptId) {
                        // for now just highlight the first word                        
                        const firstWordId = match.MatchId.replace(/.*\[0\]=(ew_0_[0-9]*).*/,"$1");
                        const lastWordId = match.MatchId.replace(/.*\[1\]=(ew_0_[0-9]*).*/,"$1");
                        const resultNumber = parseInt(match.MatchId
                            .replace(/.*prefix=([0-9]*)-.*/,"$1"));
                        this.matchTokens[firstWordId] = resultNumber;
                        if (lastWordId && lastWordId != firstWordId) {
                            // tag subsequent tokens
                            const firstWord = this.transcript.annotations[firstWordId];
                            if (firstWord) {
                                let nextWord = firstWord.next;
                                let c = 1;
                                while (nextWord && nextWord.id != lastWordId
                                      && ++c < 20) { // not for thn 20 words for safety
                                    this.matchTokens[nextWord.id] = resultNumber;
                                    nextWord = nextWord.next;
                                }
                                this.matchTokens[lastWordId] = resultNumber;
                            }
                        }
                    }
                } // next match
                if (results.matches.length) {
                    this.highlightSearchResults(pageNumber+1);
                }
            });
    }

}
