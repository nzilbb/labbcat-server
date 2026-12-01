import { Component, OnInit, Inject } from '@angular/core';

import { MessageService, LabbcatService } from 'labbcat-common';
import { DashboardItem } from '../dashboard-item';

@Component({
    selector: 'app-home',
    templateUrl: './home.component.html',
    styleUrl: './home.component.css'
})
export class HomeComponent implements OnInit {
    
    baseUrl: string;
    title: string;
    emptyDatabase = false;
    info: string;
    infoLink: string;
    link: DashboardItem[];
    sql: DashboardItem[];
    exec: DashboardItem[];
    corpora: string[]
    transcripts: { [corpusId: string] : string[] }
    transcriptCount: { [corpusId: string] : number }
    processingCorpus: { [corpusId: string] : boolean }
    page: { [corpusId: string] : number }
    
    constructor(
        private labbcatService: LabbcatService,
        private messageService: MessageService,
        @Inject('environment') protected environment
    ) {
        this.baseUrl = this.environment.baseUrl;
    }
    
    ngOnInit(): void {
        this.readItems();
        this.checkForEmptyDatabase();
        this.readInfo();
        this.readCorpora();
    }
    
    readItems(): void {
        this.labbcatService.labbcat.getDashboardItems(
            "express", (items, errors, messages) => {
                this.title = this.labbcatService.title;
                
                this.link = [];
                this.sql = [];
                this.exec = [];
                for (let i of items) {
                    const item = i as DashboardItem
                    switch (item.type) {
                        case "link":
                            this.link.push(item);
                            break;
                        case "sql":
                            this.sql.push(item);
                            break;
                        case "exec":
                            this.exec.push(item);
                            break;                            
                    }
                    this.readItem(item);
                } // next item
            });
    }
    
    readItem(item: DashboardItem): void {
        this.labbcatService.labbcat.getDashboardItem(
            item.item_id, (value, errors, messages) => {
                if (errors && errors.length) {
                    item.error = errors.join("\n");
                } 
                item.value = value;
            });
    }

    checkForEmptyDatabase(): void {
        this.labbcatService.labbcat.countMatchingTranscriptIds(
            "/.*/.test(id)", (transcriptCount, errors, messages) => {
                // if there are no transcripts, it's an empty database
                this.emptyDatabase = (transcriptCount == 0);
            });
    }
    
    readInfo(): void {
        this.labbcatService.labbcat.getInfo((info, errors, messages) => {
            const docTitle = info.replace(/.*<title>/ms,"").replace(/<\/title>.*/ms,"")
            const doc = info                
            // we only want the body of the document
                .replace(/.*<article>/ms,"").replace(/<\/article>.*/ms,"")
            // fix relative img src URLs
                .replaceAll(/ src=".\//g, ` src="${this.baseUrl}/doc/`)
            // fix relative a href URLs by fixing all hrefs
                .replaceAll(/ href="([^"]*)"/g, ` href="${this.baseUrl}doc/$1"`)
            // and then un-fixing absolute or internal ones
                .replaceAll(
                    new RegExp(` href="${this.baseUrl}doc/(http:|https:|mailto:|#)`, "g"),
                    " href=\"$1");
            if (doc) { // do we show the whole document, or just a link?
                this.labbcatService.labbcat.getSystemAttribute(
                    "docOnHomePage", (attribute, errors, messages) => {
                        if (attribute.value == "0") {
                            this.infoLink = docTitle;
                        } else {
                            this.info = doc;
                        }
                });
            }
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
}

