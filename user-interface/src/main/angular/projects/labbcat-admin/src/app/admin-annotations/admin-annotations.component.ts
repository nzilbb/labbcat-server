import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { MessageService, LabbcatService, Response, Layer } from 'labbcat-common';
import { AdminComponent } from '../admin-component';

@Component({
  selector: 'app-admin-annotations',
  templateUrl: './admin-annotations.component.html',
  styleUrl: './admin-annotations.component.css'
})
export class AdminAnnotationsComponent extends AdminComponent implements OnInit {
    layerId: string;
    loading = false;
    layer: Layer;
    stats: any;
    canEdit = true;
    schema: any;
    possibleSourceLayers: Layer[];
    showSource = false;
    source: string;
    clearing = false;
    copying = false;

    constructor(
        labbcatService: LabbcatService,
        messageService: MessageService,
        private route: ActivatedRoute
    ) {
        super(labbcatService, messageService, route);
    }
    
    ngOnInit(): void {
        this.layerId = this.route.snapshot.paramMap.get('layerId');
        if (this.layerId) { // layerId is part of the URL
            this.readLayer();
        } else { // layerId is a request parameter
            this.route.queryParams.subscribe((params) => {
                this.layerId = params["layerId"];
                this.readLayer();
            });
        }
    }
    
    readLayer(): void {
        this.canEdit = this.layerId != "word"
            && this.layerId != "utterance" && this.layerId != "turn";
        this.loading = true;
        this.labbcatService.labbcat.getLayer(this.layerId, (layer, errors, messages) => {
            this.loading = false;
            if (errors) errors.forEach(m => this.messageService.error(m));
            if (messages) messages.forEach(m => this.messageService.info(m));
            this.layer = layer as Layer;
            this.readStats();
            if (this.canEdit) {
                this.readSchema();
            }
        });
    }
    readStats(): void {
        this.loading = true;
        this.labbcatService.labbcat.createRequest(
            "annotations", null, (stats, errors, messages) => {
                this.loading = false;
                if (errors) errors.forEach(m => this.messageService.error(m));
                if (messages) messages.forEach(m => this.messageService.info(m));
                this.stats = stats;
            },
            `${this.labbcatService.labbcat.baseUrl}api/admin/annotations/${this.layerId}`)
            .send();
    }
    readSchema(): void {
        this.labbcatService.labbcat.getSchema((schema, errors, messages) => {
            this.schema = schema;
            this.possibleSourceLayers = [];
            for (let layerId of Object.keys(this.schema.layers)) {
                const layer = this.schema.layers[layerId];
                if (layer.id != this.layer.id
                    && layer.id != this.schema.participantLayerId
                    && layer.id != this.schema.corpusLayerId
                    && layer.id != this.schema.episodeLayerId) {
                    if (layer.parentId == this.layer.parentId) {
                        this.possibleSourceLayers.push(layer as Layer);
                    } else if (this.layer.parentId == this.schema.wordLayerId) {
                        // destination is a word layer
                        if (layer.id == this.schema.wordLayerId // can copy from "word"
                            || layer.parentId == "segment") { // or from segment layers
                            this.possibleSourceLayers.push(layer as Layer);
                        }
                    } else if (this.layer.parentId == this.schema.turnLayerId) {
                        // destination is a phrase layer
                        if (layer.id == this.schema.wordLayerId // can copy from "word"
                            || layer.parentId == this.schema.wordLayerId) { // or from word layers
                            this.possibleSourceLayers.push(layer as Layer);
                        }
                    }
                }
            } // next layer
        });
    }
    
    clearLayer(): void {
        if (confirm(`This will irretrievably delete all annotations from '${this.layerId}'.\nAre you sure?`)) { // TODO i18n
            this.clearing = true;
            this.labbcatService.labbcat.createRequest(
                "annotations", null, (count, errors, messages) => {
                    this.clearing = false;
                    if (errors) errors.forEach(m => this.messageService.error(m));
                    if (messages) messages.forEach(m => this.messageService.info(m));
                    this.readStats();
                },
                `${this.labbcatService.labbcat.baseUrl}api/admin/annotations/${this.layerId}`,
                "DELETE").send();
        }
    }

    copyFromLayer(): void {
        if (!this.showSource) {
            this.showSource = true;
        } else {
            if (confirm(`Are you sure you want to copy all annotations in '${this.source}' to '${this.layerId}'?`)) { // TODO i18n
                this.copying = true;
                this.labbcatService.labbcat.createRequest(
                    "annotations", null, (count, errors, messages) => {
                        this.copying = false;
                        if (errors) errors.forEach(m => this.messageService.error(m));
                        if (messages) messages.forEach(m => this.messageService.info(m));
                        this.source = "";
                        this.showSource = false;
                        this.readStats();
                    },
                    this.labbcatService.labbcat.baseUrl
                        +"api/admin/annotations/"
                        +encodeURIComponent(this.layerId)
                        +"?source="+encodeURIComponent(this.source),
                    "POST").send();
            } // confirm
        }
    }

}
