import { Component, OnInit, OnChanges, SimpleChanges, Input, Output, EventEmitter } from '@angular/core';
import { Inject } from '@angular/core';

import { LabbcatService } from '../labbcat.service';
import { Layer } from '../layer';

// TODO allow selective exclusion of layers by list

@Component({
  selector: 'lib-layer-checkboxes',
  templateUrl: './layer-checkboxes.component.html',
  styleUrls: ['./layer-checkboxes.component.css']
})
export class LayerCheckboxesComponent implements OnInit {
    /** optional already-loaded schema */
    @Input() schema: any;
    /** name attribute for checkboxes */
    @Input() name: string;
    /** Display "participant"/"transcript" as they're exported to CSV ("Speaker"/"Transcript") */
    @Input() displayCsvNames: boolean;
    /** Allow an annotation count to be specified when a layer is selected */
    @Input() includeCounts: boolean;
    /** Allow start/end anchoring to be specified when a layer is selected */
    @Input() includeAnchorSharing: boolean;
    /** Allow the relationship (containing or contained) to be specified when a spanning
        layer is selected */ 
    @Input() includeRelationship: boolean;
    /** Display icons */
    @Input() displayIcons: boolean;
    /** Display prefixes for participant/transcript attributes */
    @Input() displayAttributePrefixes: boolean;
    /** Output updated displayAttributePrefixes state */
    @Output() attributePrefixesChange = new EventEmitter<boolean>();
    /** Show the data type of each layer */
    @Input() includeDataType: boolean;
    /** Display layer counts */
    @Input() displayCounts: boolean;
    /** Show the alignment of each layer */
    @Input() includeAlignment: boolean;
    /** Show alignment as 0 for turn/word/segment */
    @Input() spoofAlignment: boolean;
    /** Show whether each layer allows vertical peers */
    @Input() includeVerticalPeers: boolean;
    /** Allow participant attribute layers to be selected */
    @Input() participant: boolean;
    /** Don't allow the 'participant' layer to be selected */
    @Input() excludeParticipant: boolean;
    /** Don't allow the 'main_participant' layer to be selected */
    @Input() excludeMainParticipant: boolean;
    /** Allow transcript attributes to be selected */
    @Input() transcript: boolean;
    /** Don't allow the 'corpus' layer to be selected */
    @Input() excludeCorpus: boolean;
    /** Don't allow the 'transcript' top-level layer to be selected */
    @Input() excludeRoot: boolean;
    /** Allow span layers to be selected */
    @Input() span: boolean;
    /** Allow phrase layers to be selected */
    @Input() phrase: boolean;
    /** Don't allow the 'turn' layer to be selected */
    @Input() excludeTurn: boolean;
    /** Don't allow the 'utterance' layer to be selected */
    @Input() excludeUtterance: boolean;
    /** Don't allow the 'word' layer to be selected */
    @Input() excludeWord: boolean;
    /** Include a layer category selector, to hide/reveal layers */
    @Input() category: boolean;
    /** Allow word layers to be selected */
    @Input() word: boolean;
    /** Allow segment layers to be selected */
    @Input() segment: boolean;
    /** Layer styles - key is the layerId, value is the CSS style definition for the layer */
    @Input() styles: { [key: string] : any };
    /** Layer background colors - key is the layerId, value is the color */
    @Input() backgroundColors: { [key: string] : string };
    /** Annotation counts - key is the layerId, value is the number of annotations (e.g. in a transcript) */
    @Input() annotationCounts: { [key: string] : any };
    /** Input list of IDs of layers whose checkbox should be disabled */
    @Input() disabled: string[];
    /** A layer ID to exclude options (annotation count, anchoring, etc.) for */
    @Input() excludeOptionsForLayerId: string[];
    /** Input list of IDs of selected (ticked) layers */
    @Input() selected: string[];
    /** Output list of IDs of selected (ticked) layers */
    @Output() selectedChange = new EventEmitter<string[]>();
    /** Input list of layers with interpreted (true) or raw (false) labels */
    @Input() interpretedRaw: { [key: string] : any };
    /** Output list of layers with interpreted (true) or raw (false) labels */
    @Output() interpretedRawChange = new EventEmitter<{ [key: string] : any }>();
    /** Input list of layers with underlines to indicate vertical peers (true) or not (false) */
    @Input() verticalPeersUnderline: { [key: string] : any };
    /** Output list of layers with underlines to indicate vertical peers (true) or not (false) */
    @Output() verticalPeersUnderlineChange = new EventEmitter<{ [key: string] : any }>();
    /** Hide controls bar, overriding the effect of any other settings that would normally trigger showing it */
    @Input() hideControls = false;
    
    participantAttributes: Layer[];
    transcriptAttributes: Layer[];
    spanLayers: Layer[];
    phraseLayers: Layer[];
    wordLayers: Layer[];
    segmentLayers: Layer[];
    imagesLocation : string;
    scopeCount = 0;
    categorySelections: any;

    constructor(
        private labbcatService: LabbcatService,
        @Inject('environment') private environment
    ) {
        this.imagesLocation = this.environment.imagesLocation;
    }

    ngOnInit(): void {
        this.scopeCount = 0;
        if (this.schema) {
            this.processSchema();
        } else {
            this.loadSchema();
        }
        if (this.participant) this.scopeCount++;
        if (this.transcript) this.scopeCount++;
        if (this.span) this.scopeCount++;
        if (this.phrase) this.scopeCount++;
        if (this.word) this.scopeCount++;
        if (this.segment) this.scopeCount++;
        if (!this.styles) this.styles = {};
        if (!this.backgroundColors) this.backgroundColors = {};
        if (!this.disabled) this.disabled = [];
        if (!this.excludeOptionsForLayerId) this.excludeOptionsForLayerId = [];
        if (!this.annotationCounts) this.annotationCounts = {};
        if (!this.interpretedRaw) this.interpretedRaw = {};
        if (!this.verticalPeersUnderline) this.verticalPeersUnderline = {};
    }

    ngOnChanges(changes: SimpleChanges): void {
        if (changes.displayCsvNames) {
            this.displayAttributePrefixes = changes.displayCsvNames.currentValue;
            sessionStorage.setItem("displayAttributePrefixes", JSON.stringify(this.displayAttributePrefixes));
        }
        if (changes.selected // are changes to 'selected' available?
                && changes.selected.previousValue && changes.selected.currentValue
                // have the selected layers actually changed?
                && (changes.selected.previousValue.length != changes.selected.currentValue.length
                    || !changes.selected.previousValue.every(function(value, index) {
                        return value === changes.selected.currentValue[index]}))) {
            this.processSchema();
        }
    }

    loadSchema(): void {
        this.labbcatService.labbcat.getSchema((schema, errors, messages) => {
            this.schema = schema;
            this.processSchema();
        })
    }
    processSchema(): void {
        this.participantAttributes = [];
        this.transcriptAttributes = [];
        this.spanLayers = [];
        this.phraseLayers = [];
        this.wordLayers = [];
        this.segmentLayers = [];
        this.categorySelections = this.categorySelections || {};
        this.displayIcons = JSON.parse(sessionStorage.getItem("displayLayerIcons")) ??
            (typeof this.displayIcons == "string" ? this.displayIcons === "true" : this.displayIcons) ??
            true;
        this.displayAttributePrefixes = JSON.parse(sessionStorage.getItem("displayAttributePrefixes")) ??
            (typeof this.displayAttributePrefixes == "string" ? this.displayAttributePrefixes === "true" : this.displayAttributePrefixes) ??
            false;
        this.displayCounts = JSON.parse(sessionStorage.getItem("displayLayerCounts")) ??
            (typeof this.displayCounts == "string" ? this.displayCounts === "true" : this.displayCounts) ??
            true;
        if (!this.selected) this.selected = [] as string[];

        // add category selectors in defined order
        for (let c in this.schema.categories) {
            if (!this.categorySelections.hasOwnProperty(c)) {
                if (c.startsWith("participant_")) { // participant attribute category
                    if (this.participant) this.categorySelections[c] = false;
                } else if (c.startsWith("transcript_")) {  // transcript attribute category
                    if (this.transcript) this.categorySelections[c] = false;
                } else  { // temporal layer category/project
                    if (this.span || this.phrase || this.word) {
                        this.categorySelections[c] = false;
                    }
                }
            }

        } // next category
        
        for (let l in this.schema.layers) {
            let layer = this.schema.layers[l] as Layer;
            if (this.selected.includes(layer.id)) {
                layer._selected = true;
                if (layer.category) {
                    this.categorySelections[layer.category] = true;
                }
            } else {
                layer._selected = false;
            }
            // fill in missing attribute hints
            if (layer.id == "participant") layer.hint = "Participant";
            if (layer.id == "main_participant") layer.hint = "Main participant";
            if (layer.id == "transcript") layer.hint = "Transcript file name";
            if (layer.id == "corpus") layer.hint = "Corpus";
            if (layer.id == "episode") layer.hint = "Series of transcripts";
            if (layer.id == "transcript_type") layer.hint = "Transcript type";
            if (layer.id == this.schema.root.id) {
                if (!this.excludeRoot) this.transcriptAttributes.push(layer);
            } else if (layer.id == "segment"
                || layer.parentId == "segment") {
                this.segmentLayers.push(layer);
            } else if (layer.id == this.schema.wordLayerId) {
                if (!this.excludeWord) this.wordLayers.push(layer);
            } else if (layer.parentId == this.schema.wordLayerId) {
                this.wordLayers.push(layer);
            } else if (layer.id == this.schema.turnLayerId) {
                if (!this.excludeTurn) this.phraseLayers.push(layer);
            } else if (layer.id == this.schema.utteranceLayerId) {
                if (!this.excludeUtterance) this.phraseLayers.push(layer);
            } else if (layer.parentId == this.schema.turnLayerId) {
                this.phraseLayers.push(layer);
            } else if (layer.id == this.schema.participantLayerId) {
                if (!this.excludeParticipant) this.participantAttributes.push(layer);
            } else if (layer.id == "main_participant") {
                if (!this.excludeMainParticipant) this.participantAttributes.push(layer);
            } else if (layer.parentId == this.schema.participantLayerId
                && layer.alignment == 0
                && layer.access == "1") { // only 'public' attributes
                this.participantAttributes.push(layer);
            } else if (layer.id == this.schema.corpusLayerId) {
                if (!this.excludeCorpus) this.transcriptAttributes.push(layer);
            } else if (layer.parentId == this.schema.root.id) {
                if (layer.alignment == 0) {
                    this.transcriptAttributes.push(layer);
                } else {
                    this.spanLayers.push(layer);
                }
            }
        } // next layer

        // now list the categories that are present
        let allLayers = [];
        if (this.participant) allLayers = allLayers.concat(this.participantAttributes);
        if (this.transcript) allLayers = allLayers.concat(this.transcriptAttributes);
        if (this.span) allLayers = allLayers.concat(this.spanLayers);
        if (this.phrase) allLayers = allLayers.concat(this.phraseLayers);
        if (this.word) allLayers = allLayers.concat(this.wordLayers);
    }
    
    Categories(): string[] {
        return Object.keys(this.categorySelections || {});
    }

    ParticipantLayerLabel(id): string {
        if (id == this.schema.participantLayerId && this.displayCsvNames) {
            return "Speaker"; // TODO i18n
        }
        if (id == this.schema.participantLayerId && this.scopeCount > 1) {
            return "Name"; // TODO i18n
        }
        if (!this.displayAttributePrefixes) {
            return id.replace(/^participant_/,"");
        }
        return id;
    }
    TranscriptLayerLabel(id): string {
        if (id == this.schema.root.id && this.displayCsvNames) {
            return "Transcript"; // TODO i18n
        }
        if (id == this.schema.root.id && this.scopeCount > 1) {
            return "Name"; // TODO i18n
        }
        if (!this.displayAttributePrefixes) {
            return id.replace(/^transcript_/,"");
        }
        return id;
    }
    IsAnchorable(layer: Layer): boolean {
        return this.includeAnchorSharing // only if enabled
            && layer.id != this.schema.turnLayerId // not system layers...
            && layer.id != this.schema.utteranceLayerId
            && layer.id != this.schema.wordLayerId
            && layer.peers // multiple child annotations
            && layer.alignment == 2; // intervals
            // N.B. not included in span layer fieldset
    }
    IsCountable(layer: Layer): boolean {
        return this.includeCounts // only if enabled
            && layer.id != this.schema.participantLayerId // not system layers...
            && layer.id != this.schema.corpusLayerId
            && layer.id != this.schema.root.id
            && layer.id != this.schema.turnLayerId
            && layer.id != this.schema.utteranceLayerId
            && layer.id != this.schema.wordLayerId
            && layer.peers; // multiple child annotations
    }

    handleCheckbox(layerId:string): void {
        this.schema.layers[layerId]._selected = !this.schema.layers[layerId]._selected;
        if (this.schema.layers[layerId]._selected) { // is it now selected?
            // add it, but in hierarchy order
            const newSelected = [];
            for (let layer of this.spanLayers) {
                if (layer._selected) newSelected.push(layer.id);
            }
            for (let layer of this.phraseLayers) {
                if (layer._selected) newSelected.push(layer.id);
            }
            for (let layer of this.wordLayers) {
                if (layer._selected) newSelected.push(layer.id);
            }
            for (let layer of this.segmentLayers) {
                if (layer._selected) newSelected.push(layer.id);
            }
            this.selected = newSelected;
        } else { // no longer selected
            this.selected = this.selected.filter(l => l != layerId); // remove it
        }
        this.selectedChange.emit(this.selected);
    }
    handleInterpretedRaw(layerId:string): void {
        if (!this.disabled || !this.disabled.includes(layerId)) {
            this.interpretedRaw[layerId] = !this.interpretedRaw[layerId];
            this.interpretedRawChange.emit(this.interpretedRaw);
        }
    }
    handleVerticalPeersUnderline(layerId:string): void {
        if (!this.disabled || !this.disabled.includes(layerId)) {
            this.verticalPeersUnderline[layerId] = !this.verticalPeersUnderline[layerId];
            this.verticalPeersUnderlineChange.emit(this.verticalPeersUnderline);
        }
    }
    toggleLayerIcons(): void {
        this.displayIcons = !this.displayIcons;
        sessionStorage.setItem("displayLayerIcons", JSON.stringify(this.displayIcons));
    }
    toggleAttributePrefixes(): void {
        this.displayAttributePrefixes = !this.displayAttributePrefixes;
        this.attributePrefixesChange.emit(this.displayAttributePrefixes);
        sessionStorage.setItem("displayAttributePrefixes", JSON.stringify(this.displayAttributePrefixes));
    }
    toggleLayerCounts(): void {
        this.displayCounts = !this.displayCounts;
        sessionStorage.setItem("displayLayerCounts", JSON.stringify(this.displayCounts));
    }
    blankZeroIncludeCount(input: HTMLInputElement): void {
        if (Number(input.value) <= 0) input.value = "";
    }
}
