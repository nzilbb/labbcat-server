import { Component, OnInit } from '@angular/core';

import { MessageService, LabbcatService, VersionInfo } from 'labbcat-common';
import { Layer, Task } from 'labbcat-common';

@Component({
    selector: 'app-praat',
    templateUrl: './praat.component.html',
    styleUrls: ['./praat.component.css']
})
export class PraatComponent implements OnInit {

    schema: any;
    participantAttributeLayers: Layer[];
    maxLayerLabelLength: number;
    layerCategories: string[];
    
    csv: File;
    rowCount: number;
    headers: string[];
    transcriptColumn: number;
    participantColumn: number;
    startTimeColumn: number;
    endTimeColumn: number;
    
    praatVersion: string;
    
    windowOffset = 0.025;

    showAdvancedFormantSettings = false;
    showAdvancedFastTrackSettings = false;
    showAdvancedPitchSettings = false;
    showAdvancedIntensitySettings = false;
    showCustomScript = false;
    showAttributeVariables = false;

    extractF1 = true;
    extractF2 = true;
    extractF3 = false;
    samplePoints = "0.5";
    useClassicFormant = true;
    scriptFormant = "To Formant (burg): 0.0025, 5, formantCeiling, 0.025, 50";
    formantDifferentiateParticipants = true;
    formantDifferentiationLayerId: string;
    formantOtherPattern = [ "M" ];
    formantCeilingDefault = 5500; // female
    formantCeilingOther = [ 5000 ]; // male

    // FastTrack settings:
    useFastTrack = !this.useClassicFormant;
    // general settings
    fastTrackTimeStep = 0.002;
    //fastTrackBasisFunctions = "dct";
    //fastTrackErrorMethod = "mae";
    fastTrackTrackingMethod = "burg";
    fastTrackEnableF1FrequencyHeuristic = true;
    fastTrackMaximumF1FrequencyValue = 1200;
    fastTrackEnableF1BandwidthHeuristic = false;
    fastTrackMaximumF1BandwidthValue = 500;
    fastTrackEnableF2BandwidthHeuristic = false;
    fastTrackMaximumF2BandwidthValue = 600;
    fastTrackEnableF3BandwidthHeuristic = false;
    fastTrackMaximumF3BandwidthValue = 900;
    fastTrackEnableF4FrequencyHeuristic = true;
    fastTrackMinimumF4FrequencyValue = 2900;
    fastTrackEnableRhoticHeuristic = true;
    fastTrackEnableF3F4ProximityHeuristic = true;
    // analysis settings
    fastTrackDifferentiateParticipants = true;
    fastTrackDifferentiationLayerId: string;
    fastTrackOtherPattern = [ "M" ];
    fastTrackLowestAnalysisFrequencyDefault = 5000; // female
    fastTrackLowestAnalysisFrequencyOther = [ 4500 ]; // male
    fastTrackHighestAnalysisFrequencyDefault = 7000; // female
    fastTrackHighestAnalysisFrequencyOther = [ 6500 ]; // male
    fastTrackNumberOfSteps = 20;
    fastTrackNumberOfCoefficients = 5;
    fastTrackNumberOfFormants = 3;
    fastTrackCoefficients = false;
    
    extractMinimumPitch = false;
    extractMeanPitch = false;
    extractMaximumPitch = false;
    pitchDifferentiateParticipants = true;
    pitchDifferentiationLayerId: string;
    pitchOtherPattern = [ "M" ];
    pitchFloorDefault = 50; // female
    // to avoid praat error “pitch floor” must not be less than 37.5 Hz.:
    pitchFloorOther = [ 38 ]; // male
    pitchCeilingDefault = 500; // female
    pitchCeilingOther = [ 250 ]; // male
    pitchTopDefault = 800; // female
    pitchTopOther = [ 500 ]; // male
    voicingThresholdDefault = 0.45; // female (0.5 for raw autocorrelation/cross-correlation)
    voicingThresholdOther = [ 0.45 ]; // male (0.4 for raw autocorrelation/cross-correlation)
    octaveCost = 0.055; // filtered autocorrelation/cross-correlation (0.01 for raw)
    pitchCommand = "To Pitch (filtered autocorrelation)";
    scriptPitch = "To Pitch (filtered autocorrelation): 0, pitchFloor, pitchCeiling, 15, \"no\", 0.03, 0.09, voicingThreshold, octaveCost, 0.35, 0.14";
    
    extractMaximumIntensity = false;
    intensityDifferentiateParticipants = true;
    intensityDifferentiationLayerId: string;
    intensityOtherPattern = [ "M" ];
    intensityPitchFloorDefault = 60; // female
    intensityPitchFloorOther = [ 30 ]; // male
    scriptIntensity = "To Intensity: intensityPitchFloor, 0, \"yes\"";
    
    formantChanged = false;
    pitchChanged = false;
    intensityChanged = false;
    
    extractCOG1 = false;
    extractCOG2 = false;
    extractCOG23 = false;

    customScriptLayers = [];
    customScript = "";    

    threadId: string;
    task: Task;

    constructor(
        private labbcatService: LabbcatService,
        private messageService: MessageService) { }
    
    ngOnInit(): void {
        // get layer schema so we can identify participant attributes
        this.labbcatService.labbcat.getSchema((schema, errors, messages) => {
            this.schema = schema;
            this.participantAttributeLayers = [];
            this.layerCategories = [];
            for (let layerId in schema.layers) {
                const layer = schema.layers[layerId] as Layer;
                if (layer.parentId == this.schema.participantLayerId
                    && layer.alignment == 0
                    && layer.id != "main_participant") {  // participant attribute
                    this.participantAttributeLayers.push(layer)
                    if (!this.layerCategories.includes(layer.category)) {
                        this.layerCategories.push(layer.category);
                    }
                } // participant attribute
            } // next layer
            let genderLayer = this.participantAttributeLayers.find(
                layer=>/(gender|sex)/i.test(layer.id));
            if (genderLayer) {
                this.formantDifferentiationLayerId = genderLayer.id;
                this.fastTrackDifferentiationLayerId = genderLayer.id;
                this.pitchDifferentiationLayerId = genderLayer.id;
                this.intensityDifferentiationLayerId = genderLayer.id;
            }
            this.maxLayerLabelLength = Math.max(...this.participantAttributeLayers.map(a => a.id.length));
        });
        this.readServerVersions();
    }
    
    readServerVersions(): void {
        this.labbcatService.labbcat.versionInfo((versions, errors, messages) => {
            const versionString = versions['ThirdPartySoftware']['Praat'].replaceAll('\u0000','').match(/\d+\.\d+\.\d+/);
            this.praatVersion = versionString ? versionString[0] : null;
        });
    }

    /** Called when a CSV file is selected; parses the file to determine CSV fields. */
    selectFile(files: File[]): void {
        if (files.length == 0) return;
        this.csv = files[0]
        if (!this.csv.name.endsWith(".csv") && !this.csv.name.endsWith(".tsv")) {
            this.messageService.error("File must be a CSV search results file.")
            this.csv = null;
            return;
        }
        
        const reader = new FileReader();
        const component = this;
        reader.onload = () => {  
            const csvData = reader.result;  
            let csvRecordsArray = (<string>csvData).split(/\r\n|\n/);
            // remove blank lines
            csvRecordsArray = csvRecordsArray.filter(l=>l.length>0);
            if (csvRecordsArray.length == 0) {
                component.messageService.error("File is empty: " + component.csv.name);
            } else {
                this.rowCount = csvRecordsArray.length - 1; // (don't count header line)
                    
                // get headers...
                const firstLine = csvRecordsArray[0];
                // split the line into fields
                let delimiter = ",";
                if (firstLine.match(/.*\t.*/)) delimiter = "\t";
                else if (firstLine.match(/.;.*/)) delimiter = ";";
                const fields = firstLine.split(delimiter);
                // the fields might be quoted, so remove quotes
                component.headers = fields.map(f=>f.replace(/^"(.*)"$/g, "$1"))

                // set default column selections...
                this.transcriptColumn = this.headers.findIndex(
                    h=>/^transcript$/i.test(h))
                this.participantColumn = this.headers.findIndex(
                    h=>/^(speaker|participant|who)$/i.test(h))
                this.startTimeColumn = this.headers.findIndex(
                    h=>/^(segmentstart|segment start|target segment start)$/i.test(h))
                if (this.startTimeColumn < 0) { // nothing found
                    // anthing ending in ... start
                    this.startTimeColumn = this.headers.findIndex(
                        h=>/[ .]start$/i.test(h))
                }
                this.endTimeColumn = this.headers.findIndex(
                    h=>/^(segmentend|segment end|target segment end)$/i.test(h))
                if (this.endTimeColumn < 0) { // nothing found
                    // anthing ending in ... end
                    this.endTimeColumn = this.headers.findIndex(
                        h=>/[ .]end$/i.test(h))
                }
                
            }
        };
        reader.onerror = function () {  
            component.messageService.error("Error reading " + component.csv.name);
        };
        reader.readAsText(this.csv);
        
    }

    /** This function stops inputs bound to array elements losing focus when typing. */
    trackByFn(index, item) {
        return index;
    }
    
    /** Add another formant settings option */
    formantAddOther(): void {
        this.formantOtherPattern.push("");
        this.formantCeilingOther.push(this.formantCeilingDefault);
    }
    /** Remove last formant settings option */
    formantRemoveOther(): void {
        this.formantOtherPattern.pop();
        this.formantCeilingOther.pop();
    }
    
    /** Add another fastTrack settings option */
    fastTrackAddOther(): void {
        this.fastTrackOtherPattern.push("");
        this.fastTrackLowestAnalysisFrequencyOther.push(this.fastTrackLowestAnalysisFrequencyDefault);
        this.fastTrackHighestAnalysisFrequencyOther.push(this.fastTrackHighestAnalysisFrequencyDefault);
    }
    /** Remove last fastTrack settings option */
    fastTrackRemoveOther(): void {
        this.fastTrackOtherPattern.pop();
        this.fastTrackLowestAnalysisFrequencyOther.pop();
        this.fastTrackHighestAnalysisFrequencyOther.pop();
    }
    
    /** Add another pitch settings option */
    pitchAddOther(): void {
        this.pitchOtherPattern.push("");
        this.pitchFloorOther.push(this.pitchFloorDefault);
        this.pitchCeilingOther.push(this.pitchCeilingDefault);
        this.voicingThresholdOther.push(this.voicingThresholdDefault);
    }
    /** Remove last pitch settings option */
    pitchRemoveOther(): void {
        this.pitchOtherPattern.pop();
        this.pitchFloorOther.pop();
        this.pitchCeilingOther.pop();
        this.voicingThresholdOther.pop();
    }

    /** Add another intensity settings option */
    intensityAddOther(): void {
        this.intensityOtherPattern.push("");
        this.intensityPitchFloorOther.push(this.pitchFloorDefault);
    }
    /** Remove last intensity settings option */
    intensityRemoveOther(): void {
        this.intensityOtherPattern.pop();
        this.intensityPitchFloorOther.pop();
    }

    /** Select participant attribute for inclusion in custom script */
    toggleCustomScriptLayer(id: string): void {
        if (this.customScriptLayers.includes(id)) { // id is in the list
            // remove id
            this.customScriptLayers = this.customScriptLayers.filter(l=>l!=id);
        } else {
            // add id
            this.customScriptLayers.push(id);
        }
    }

    scriptFile: File;
    /** Load script from local file */
    loadScript(files: File[]): void {
        if (files.length == 0) return;
        this.scriptFile = files[0];
        const reader = new FileReader();
        const component = this;
        // reader.readAsText(file);
        reader.onload = () => {  
            try {
                component.customScript = (<string>reader.result);
            } catch(exception) {
                component.messageService.error(
                    "Unable to parse " + component.scriptFile.name + ": " + exception); 
            }
        };
        reader.onerror = function () {  
            component.messageService.error("Error reading " + component.scriptFile.name);
        };
        reader.readAsText(component.scriptFile);
    }

    /** Save the current script to a local file */
    saveScript(): void {
        try {
            const scriptAsBlob = new Blob([this.customScript], {type:'text/plain'});
            const downloadLink = document.createElement("a");
            let fileName = "process.praat";
            try {
                fileName = this.scriptFile.name;
            } catch(x) {}
            downloadLink.download = fileName;
            downloadLink.style.display = "none";
            downloadLink.innerHTML = "Download File";
            downloadLink.href = (window.URL||window.webkitURL).createObjectURL(scriptAsBlob);
            document.body.appendChild(downloadLink);
            downloadLink.click();
        } catch(X) {
            this.messageService.error(X);
        }
    }

    /** Convert a layer ID into a praat script variable name */
    praatVariableName(id: string): string {
        return id.replace(/[^A-Za-z0-9]/g, "_");
    }

    /** Adjust pitch script parameters to account for difference between filtered and raw autocorrelation/cross-correlation
        (see https://praat.org/manual/how_to_choose_a_pitch_analysis_method.html and https://praat.org/manual/Intro_4_2__Configuring_the_pitch_contour.html)
        */
    adjustPitchParams(): void {
        if (this.pitchCommand.includes('filtered') || (this.pitchCommand == "Custom" && this.scriptPitch.includes('filtered'))) {
            this.pitchFloorDefault = 50;
            this.voicingThresholdDefault = 0.45;
            if (this.pitchDifferentiateParticipants && this.pitchOtherPattern.includes("M")) {
                // to avoid praat error “pitch floor” must not be less than 37.5 Hz.:
                this.pitchFloorOther[this.pitchOtherPattern.indexOf("M")] = 38;
                this.voicingThresholdOther[this.pitchOtherPattern.indexOf("M")] = 0.45;
            }
            this.octaveCost = 0.055;
        } else if (this.pitchCommand.includes('raw')) {
            this.pitchFloorDefault = 60;
            this.voicingThresholdDefault = 0.5;
            if (this.pitchDifferentiateParticipants && this.pitchOtherPattern.includes("M")) {
                // to avoid praat error “pitch floor” must not be less than 37.5 Hz.:
                this.pitchFloorOther[this.pitchOtherPattern.indexOf("M")] = 38;
                this.voicingThresholdOther[this.pitchOtherPattern.indexOf("M")] = 0.4;
            }
            this.octaveCost = 0.01;
        }
    }

    processing = false;
    processingError = "";
    /** start processing */
    process(): void {
        if (this.formantChanged && !this.extractF1 && !this.extractF2 && !this.extractF3) {
            if (!confirm("You have changed formant settings but you haven't selected a formant measure to extract." // TODO i18n
                         + "\nAre you sure you want to continue?")) {
                return;
            }
            // don't ask until changed again
            this.formantChanged = false;
        }
        if (this.pitchChanged && !this.extractMinimumPitch && !this.extractMeanPitch && !this.extractMaximumPitch) {
            if (!confirm("You have changed pitch settings but you haven't selected a pitch measure to extract." // TODO i18n
                         + "\nAre you sure you want to continue?")) {
                return;
            }
            // don't ask until changed again
            this.pitchChanged = false;
        }
        if (this.intensityChanged && !this.extractMaximumIntensity) {
            if (!confirm("You have changed intensity settings but you haven't selected an intensity measure to extract." // TODO i18n
                         + "\nAre you sure you want to continue?")) {
                return;
            }
            // don't ask until changed again
            this.intensityChanged = false;
        }
        
        this.processing = true;
        this.processingError = "";
        this.threadId = null;
        this.labbcatService.labbcat.praat(
            this.csv, this.transcriptColumn, this.participantColumn, this.startTimeColumn,
            this.endTimeColumn, this.windowOffset, true, { // measurementParameters:
                extractF1: this.extractF1,
                extractF2: this.extractF2,
                extractF3: this.extractF3,
                samplePoints: this.samplePoints,
                formantCeilingDefault: this.formantCeilingDefault,
                formantDifferentiationLayerId: this.formantDifferentiationLayerId,
                formantOtherPattern: !this.formantDifferentiateParticipants?[]
                    :this.formantOtherPattern,
                formantCeilingOther: !this.formantDifferentiateParticipants?[]
                    :this.formantCeilingOther,
                scriptFormant: this.scriptFormant,
                
                useFastTrack: this.useFastTrack,
                fastTrackTimeStep: this.fastTrackTimeStep,
                //fastTrackBasisFunctions: this.fastTrackBasisFunctions,
                //fastTrackErrorMethod: this.fastTrackErrorMethod,
                fastTrackTrackingMethod: this.fastTrackTrackingMethod,
                fastTrackEnableF1FrequencyHeuristic: this.fastTrackEnableF1FrequencyHeuristic,
                fastTrackMaximumF1FrequencyValue: this.fastTrackMaximumF1FrequencyValue,
                fastTrackEnableF1BandwidthHeuristic: this.fastTrackEnableF1BandwidthHeuristic,
                fastTrackMaximumF1BandwidthValue: this.fastTrackMaximumF1BandwidthValue,
                fastTrackEnableF2BandwidthHeuristic: this.fastTrackEnableF2BandwidthHeuristic,
                fastTrackMaximumF2BandwidthValue: this.fastTrackMaximumF2BandwidthValue,
                fastTrackEnableF3BandwidthHeuristic: this.fastTrackEnableF3BandwidthHeuristic,
                fastTrackMaximumF3BandwidthValue: this.fastTrackMaximumF3BandwidthValue,
                fastTrackEnableF4FrequencyHeuristic: this.fastTrackEnableF4FrequencyHeuristic,
                fastTrackMinimumF4FrequencyValue: this.fastTrackMinimumF4FrequencyValue,
                fastTrackEnableRhoticHeuristic: this.fastTrackEnableRhoticHeuristic,
                fastTrackEnableF3F4ProximityHeuristic: this.fastTrackEnableF3F4ProximityHeuristic,
                fastTrackNumberOfSteps: this.fastTrackNumberOfSteps,
                fastTrackNumberOfCoefficients: this.fastTrackNumberOfCoefficients,
                fastTrackNumberOfFormants: this.fastTrackNumberOfFormants,
                fastTrackCoefficients: this.fastTrackCoefficients,
                fastTrackDifferentiationLayerId: this.fastTrackDifferentiationLayerId,
                fastTrackOtherPattern: !this.fastTrackDifferentiateParticipants?[]
                    :this.fastTrackOtherPattern,
                fastTrackLowestAnalysisFrequencyDefault: this.fastTrackLowestAnalysisFrequencyDefault,
                fastTrackHighestAnalysisFrequencyDefault: this.fastTrackHighestAnalysisFrequencyDefault,
                fastTrackLowestAnalysisFrequencyOther: !this.fastTrackDifferentiateParticipants?[]
                    :this.fastTrackLowestAnalysisFrequencyOther,
                fastTrackHighestAnalysisFrequencyOther: !this.fastTrackDifferentiateParticipants?[]
                    :this.fastTrackHighestAnalysisFrequencyOther,
                
                extractMinimumPitch: this.extractMinimumPitch,
                extractMeanPitch: this.extractMeanPitch,
                extractMaximumPitch: this.extractMaximumPitch,
                pitchFloorDefault: this.pitchFloorDefault,
                pitchCeilingDefault: this.pitchCommand.includes('filtered')
                    || (this.pitchCommand == "Custom" && (!this.scriptPitch || this.scriptPitch.includes('filtered')))
                    ? this.pitchTopDefault
                    : this.pitchCeilingDefault,
                voicingThresholdDefault: this.voicingThresholdDefault,
                pitchDifferentiationLayerId: this.pitchDifferentiationLayerId,
                pitchOtherPattern: !this.pitchDifferentiateParticipants?[]
                    :this.pitchOtherPattern,
                pitchFloorOther: !this.pitchDifferentiateParticipants?[]
                    :this.pitchFloorOther,
                pitchCeilingOther: !this.pitchDifferentiateParticipants?[]
                    : this.pitchCommand.includes('filtered')
                    || (this.pitchCommand == "Custom" && (!this.scriptPitch || this.scriptPitch.includes('filtered')))
                    ? this.pitchTopOther
                    : this.pitchCeilingOther,
                voicingThresholdOther: !this.pitchDifferentiateParticipants?[]
                    :this.voicingThresholdOther,
                scriptPitch: 'octaveCost = ' + this.octaveCost + '\n' + //shim
                    (this.pitchCommand == 'Custom' && !this.scriptPitch
                    ? 'To Pitch (filtered autocorrelation): 0, pitchFloor, pitchCeiling, 15, \"no\", 0.03, 0.09, voicingThreshold, octaveCost, 0.35, 0.14' //shim
                    : this.pitchCommand == 'Custom' && this.scriptPitch
                    ? this.scriptPitch
                    : this.pitchCommand.includes('filtered')
                    ? this.pitchCommand + ': 0, pitchFloor, pitchCeiling, 15, \"no\", 0.03, 0.09, voicingThreshold, octaveCost, 0.35, 0.14'
                    : this.pitchCommand + ': 0, pitchFloor, pitchCeiling, 15, \"no\", 0.03, voicingThreshold, octaveCost, 0.35, 0.14'),
                extractMaximumIntensity: this.extractMaximumIntensity,
                intensityPitchFloorDefault: this.intensityPitchFloorDefault,
                intensityDifferentiationLayerId: this.intensityDifferentiationLayerId,
                intensityOtherPattern: !this.intensityDifferentiateParticipants?[]
                    :this.intensityOtherPattern,
                intensityPitchFloorOther: !this.intensityDifferentiateParticipants?[]
                    :this.intensityPitchFloorOther,
                scriptIntensity: this.scriptIntensity,
                extractCOG1: this.extractCOG1,
                extractCOG2: this.extractCOG2,
                extractCOG23: this.extractCOG23,
                script: this.customScript,
                attributes: this.customScriptLayers
            }, (response, errors, messages) => {
                
                if (errors) errors.forEach(m => this.messageService.error(m));
                if (messages) messages.forEach(m => this.messageService.info(m));
                if (response) {
                    this.threadId = response.threadId;
                } else {
                    this.processing = false;
                    if (errors && errors[0]) this.processingError = errors[0];
                }
            }, (evt) => {
                if (evt.lengthComputable) {
  	            const percentComplete = Math.round(evt.loaded * 100 / evt.total);
	            console.log("Uploading: " + percentComplete + "%");
                }
            });
    }
    processFromTextbox(): void {
        if (!(this.extractF1 || this.extractF2 || this.extractF3 || this.extractMinimumPitch || this.extractMeanPitch || this.extractMaximumPitch || this.extractMaximumIntensity || this.extractCOG1 || this.extractCOG2 || this.extractCOG23 || this.customScript)) {
            this.messageService.error("Select at least one measure to extract, or specify a custom script"); // TODO i18n
            return;
        }
        if ((this.extractF1 || this.extractF2 || this.extractF3) && !this.samplePoints) {
            this.messageService.error("Specify at least one sample point for formant measurement"); // TODO i18n
            return;
        }
        this.process();
    }
    /** finished processing */
    finished(task: Task): void {
        this.processing = false;
        if (task.resultUrl) {
            console.log(task.resultUrl);
        }
    }
}
