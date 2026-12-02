import { Component, OnInit, Inject } from '@angular/core';
import { MessageService, LabbcatService } from 'labbcat-common';
import { Match } from '../match';

@Component({
  selector: 'app-browse',
  templateUrl: './browse.component.html',
  styleUrl: './browse.component.css'
})
export class BrowseComponent {

    baseUrl: string;
    title: string;
    corpora: string[]
    transcripts: { [corpusId: string] : string[] }
    transcriptCount: { [corpusId: string] : number }
    processingCorpus: { [corpusId: string] : boolean }
    page: { [corpusId: string] : number }
    query: string;
    searching = false;
    threadId: string;
    loadingResults = false;
    resultsPage: number;
    matchCount: number;
    matchesLoaded: number;
    matches: { [transcriptId: string] : Match[] };
    constructor(
        private labbcatService: LabbcatService,
        private messageService: MessageService,
        @Inject('environment') protected environment
    ) {
        this.baseUrl = this.environment.baseUrl;
    }
    
    ngOnInit(): void {
        this.readTitle();
        this.readCorpora();
    }
    
    readTitle(): void {
        this.labbcatService.labbcat.getSystemAttribute(
            "title", (title, errors, messages) => {
                if (title) this.title = title.value;
            });
    }
    
    readCorpora(): void {
        this.labbcatService.labbcat.getCorpusIds((corpora, errors, messages) => {
            this.corpora = corpora;
            this.transcripts = {};
            this.transcriptCount = {};
            this.processingCorpus = {};
            this.page = {};
            for (let corpusId of corpora) {
                this.transcripts[corpusId] = [];
                this.transcriptCount[corpusId] = 0;
                this.processingCorpus[corpusId] = false;
                this.page[corpusId] = -1;
                const escapedId = corpusId.replace(/'/g, "\\'");
                this.labbcatService.labbcat.countMatchingTranscriptIds(
                    `first("corpus").label == "${escapedId}"`, (count, errors, messages)=>{
                        this.transcriptCount[corpusId] = count;
                    });
            }
        });
    }

    clickCorpus(corpusId: string): void {
        if (!this.transcripts[corpusId].length) { // no transcripts yet
            this.nextPage(corpusId);
        }
    }

    nextPage(corpusId: string): void {
        // load next page of transcripts
        this.processingCorpus[corpusId] = true;
        this.page[corpusId]++;
        const escapedId = corpusId.replace(/'/g, "\\'");
        this.labbcatService.labbcat.getMatchingTranscriptIds(
            `first("corpus").label == "${escapedId}"`, 10, this.page[corpusId], null,
            (transcriptIds, errors, messages) => {
                this.processingCorpus[corpusId] = false;
                for (let id of transcriptIds) {
                    this.transcripts[corpusId].push(id);
                }
            });
    }

    search(): void {
        if (!this.query) return;
        this.searching = true;
        this.matches = null;
        this.threadId = null;
        const matrix = {
            columns: this.query
                .replace(/\s\s+/g," ") // collapse multiple spaces
                .split(" ") // split into words
                .map(word => {
                    return { // each word becomes a column
                        layers: { orthography: { pattern: word } }
                    };
                })
        };
        this.labbcatService.labbcat.search(
            matrix, (result, errors, messages) => {
                if (errors) errors.forEach(m => this.messageService.error(m));
                if (messages) messages.forEach(m => this.messageService.info(m));
                this.threadId = result.threadId;
                this.searching = true;
                this.resultsPage = -1;
                this.matches = {}
                this.matchesLoaded = 0;
        });
    }
    
    nextResultsPage(): void {
        this.searching = false;
        this.resultsPage++;
        this.loadingResults = true;
        this.labbcatService.labbcat.getMatches(
            this.threadId, 3, 10, this.resultsPage, (results, errors, messages) => {
                this.loadingResults = false;
                if (errors) errors.forEach(m => this.messageService.error(m));
                if (messages) messages.forEach(m => this.messageService.info(m));
                this.matchCount = results.matchCount;
                for (let match of results.matches) {
                    if (!(match.Transcript in this.matches)) {
                        this.matches[match.Transcript] = [];
                    }
                    this.matches[match.Transcript].push(match as Match);
                    this.matchesLoaded++;
                } // next match
            });
    }
    
    // extract the transcript URL # from the MatchId
    matchHash(match: Match): string {
        // match.MatchId for word-based searches is something like:
        // g_571;em_12_123;n_234-n_345;p_456;#=ew_0_567;prefix=16-;[0]=ew_0_567;[1]=ew_0_678
        // and for segment-based searches:
        // g_571;em_12_123;n_234-n_345;p_456;#=es_1_567;prefix=16-;[0]=ew_0_678;[1]=ew_0_789
        
        // for the transcript page hash, we want the ID of the first word, i.e. [0]=...
        let hash = match.MatchId
            .replace(/.*\[0\]=/,"")  // remove everything up to [0]=
            .replace(/;.*/,""); // remove everything after ;
        if (!hash) { // fall back to #=...
            hash =  match.MatchId
                .replace(/.*#=/,"")  // remove everything up to #=
                .replace(/;.*/,""); // remove everything after ;
        }
        return hash;
    }

    keys(o: object): string[] {
        return Object.keys(o);
    }
}
