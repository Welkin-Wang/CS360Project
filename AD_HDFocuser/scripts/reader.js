/*
 * File: reader.js
 * Authors: Yunxi Wang and Branden Secaira
 * Purpose: Handles document loading and reader controls.
 */
// PDF.js documentation:
// https://mozilla.github.io/pdf.js/getting_started/
import * as pdfjsLib from "./pdfjs/pdf.mjs";

// set the worker source for PDF.js to the correct path in the extension.
pdfjsLib.GlobalWorkerOptions.workerSrc =
    chrome.runtime.getURL("scripts/pdfjs/pdf.worker.mjs");

//all the variables for the reader page
const websiteInput = document.getElementById('websiteInput');
const extractBtn = document.getElementById('extractBtn');
const displayText = document.getElementById('displayText');
const pdfInput = document.getElementById("pdfInput");
const readerStatus = document.getElementById("readerStatus");
const documentSource = document.getElementById("documentSource");
const documentTitle = document.getElementById("documentTitle");
const documentAuthor = document.getElementById("documentAuthor");
const textSize = document.getElementById("textSize");
const textSizeValue = document.getElementById("textSizeValue");
const lineSpacing = document.getElementById("lineSpacing");
const lineSpacingValue = document.getElementById("lineSpacingValue");
const bionicToggle = document.getElementById("bionicToggle");
const lineFocusToggle = document.getElementById("lineFocusToggle");
const originalPagePanel = document.getElementById("originalPagePanel");
const originalPageNumber = document.getElementById("originalPageNumber");
const showOriginalPage = document.getElementById("showOriginalPage");
const originalPageStatus = document.getElementById("originalPageStatus");
const originalPagePreview = document.getElementById("originalPagePreview");

// Keep the loaded PDF available to the preview button.
let originalPdf = null;

// Ignore preview results from older requests.
let originalPreviewRequest = 0;
const previousSentence = document.getElementById("previousSentence");
const speechToggle = document.getElementById("speechToggle");
const nextSentence = document.getElementById("nextSentence");
const speechRate = document.getElementById("speechRate");
const speechRateValue = document.getElementById("speechRateValue");

let speechSentences = [];
let currentSentenceIndex = 0;
let speechPlaying = false;

// Get the extracted text and separate it into sentences for TTS.
function getSpeechSentences() {
    const textElements = displayText.querySelectorAll("p, h3, figcaption");
    speechSentences = [];

    textElements.forEach(function (element) {
        const originalText = element.dataset.originalText || element.textContent;

        // Separate the text into individual sentences.
        const sentences = originalText.match(/[^.!?]+[.!?]+["'’”)]*\s*|[^.!?]+$/g) || [originalText];

        sentences.forEach(function (sentence) {
            if (sentence.trim() !== "") {
                speechSentences.push(sentence.trim());
            }
        });
    });
}

// Read the sentence at the current index.
function speakSentence(index) {
    // Stop if there are no sentences to read.
    if (speechSentences.length === 0) {
        return;
    }

    // Stop if the index is outside the sentence list.
    if (index < 0 || index >= speechSentences.length) {
        speechSynthesis.cancel();
        speechPlaying = false;
        speechToggle.textContent = "Play";
        return;
    }

    // Update the current sentence.
    currentSentenceIndex = index;

    // Cancel any previous speech.
    speechSynthesis.cancel();

    // Create a speech object containing the current sentence.
    const utterance = new SpeechSynthesisUtterance(speechSentences[currentSentenceIndex]);

    //Utterance.rate derived from https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisUtterance/rate
    //This is to set the speed in which the TTS is speaking and allows us to change it
    // Set the reading speed.
    utterance.rate = Number(speechRate.value);

    // Update the button when the sentence finishes.
    utterance.onend = function () {
        if (speechPlaying) {
            currentSentenceIndex++;

            if (currentSentenceIndex < speechSentences.length) {
                speakSentence(currentSentenceIndex);
            } else {
                currentSentenceIndex = speechSentences.length - 1;
                speechPlaying = false;
                speechToggle.textContent = "Play";
            }
        }
    };
    // Read the sentence.
    speechSynthesis.speak(utterance);
}

// Move to the previous sentence.
previousSentence.addEventListener("click", function () {

    // Get the extracted sentences.
    getSpeechSentences();

    // Move backward one sentence.
    if (currentSentenceIndex > 0) {
        currentSentenceIndex--;
    }

    // Start reading the selected sentence.
    speechPlaying = true;
    speechToggle.textContent = "Pause";
    speakSentence(currentSentenceIndex);
});

// Move to the next sentence.
nextSentence.addEventListener("click", function () {

    // Get the extracted sentences.
    getSpeechSentences();

    // Move forward one sentence.
    if (currentSentenceIndex < speechSentences.length - 1) {
        currentSentenceIndex++;
    }

    // Start reading the selected sentence.
    speechPlaying = true;
    speechToggle.textContent = "Pause";
    speakSentence(currentSentenceIndex);
});

// Play and pause the speech reader.
speechToggle.addEventListener("click", function () {

    // Get the extracted sentences.
    getSpeechSentences();

    // Stop if there is no text to read.
    if (speechSentences.length === 0) {
        return;
    }

    // Pause the speech if it is currently playing.
    if (speechPlaying) {
        speechSynthesis.pause();
        speechPlaying = false;
        speechToggle.textContent = "Play";

    } else {

        // Resume the speech if it was paused.
        if (speechSynthesis.paused) {
            speechSynthesis.resume();
            speechPlaying = true;
            speechToggle.textContent = "Pause";

        } else {

            // Start reading the current sentence.
            if (currentSentenceIndex >= speechSentences.length) {
                currentSentenceIndex = 0;
            }

            speechPlaying = true;
            speechToggle.textContent = "Pause";
            speakSentence(currentSentenceIndex);
        }
    }
});

// Change the speech reading speed.
speechRate.addEventListener("input", function () {

    // Get the current reading speed.
    const currentRate = speechRate.value;

    // Update the displayed reading speed.
    speechRateValue.textContent = currentRate + "x";

    // Restart the current sentence at the new speed if playing.
    if (speechPlaying) {
        speakSentence(currentSentenceIndex);
    }
});

//Keep track of which reading features are enabled
let bionicReading = false;
let lineFocusEnabled = false;

//Variables for Sentence Focus and Reading Mask
const sentenceFocusToggle = document.getElementById("sentenceFocusToggle");
const readingMaskToggle = document.getElementById("maskToggle");

let sentenceFocusEnabled = false;
let readingMaskEnabled = false;

//Change the document text size when the slider moves
textSize.addEventListener("input", function () {

    // Get the current slider value.
    const currentSize = textSize.value;

    //Change the font size of the extracted document
    displayText.style.fontSize = currentSize + "px";

    // Update the displayed number.
    textSizeValue.textContent = currentSize + "px";
});

// Change the spacing between lines when the slider moves
lineSpacing.addEventListener("input", function () {

    // Get the current line spacing value.
    const currentSpacing = lineSpacing.value;

    // Change the line spacing of the extracted document
    displayText.style.lineHeight = currentSpacing;

    // Update the displayed number.
    lineSpacingValue.textContent = currentSpacing;
});

// Add Bionic Reading formatting to a piece of text
function addBionicFormatting(element, text) {

    // Separate the words while keeping their spaces.
    //regular expression usage derived from https://www.w3schools.com/js/js_regexp_quantifiers.asp
    //regular expression usage here and afterwards is to make sure we identify all possible letters or
    //punctuation to detect what MIGHT be sentences or words. I added special accented characters just in case
    //a text might have those and so the code does not break if it encounters those. 
    const words = text.split(/(\s+)/);

    words.forEach(function (word) {

        // Leave spaces unchanged
        if (word.trim() === "") {
            element.appendChild(document.createTextNode(word));
            return;
        }

        // Separate punctuation from the letters
        //Match derived from https://www.w3schools.com/jsref/jsref_match.asp
        //Works with the regular expressions to find any letters or punctuation for the functions below
        const wordMatch = word.match(/^([^A-Za-zÀ-ÿ]*)([A-Za-zÀ-ÿ]+)(.*)$/);

        if (wordMatch) {
            const beginning = wordMatch[1];
            const letters = wordMatch[2];
            const ending = wordMatch[3];

            //Bold the first half of the word
            //Math.ceil() derived from https://www.w3schools.com/jsref/jsref_ceil.asp
            //Allows us to round up to the nearest number when considering the length of a word and how much to bold
            const boldLength = Math.ceil(letters.length / 2);

            //Create the bold portion
            const boldPart = document.createElement("strong");
            boldPart.className = "bionic-bold";
            boldPart.textContent = letters.substring(0, boldLength);

            // Add punctuation before the word
            element.appendChild(document.createTextNode(beginning));

            // Add the bold portion
            element.appendChild(boldPart);

            // Add the remaining letters and punctuation
            element.appendChild(document.createTextNode(
                letters.substring(boldLength) + ending
            ));

        } else {

            element.appendChild(document.createTextNode(word));
        }
    });
}

//Rebuild the extracted text with the enabled reading features
function renderTextFeatures() {

    //Find all paragraphs, headings, and captions
    const textElements = displayText.querySelectorAll("p, h3, figcaption");

    textElements.forEach(function (element) {

        // Save the original text before formatting it
        if (element.dataset.originalText === undefined) {
            element.dataset.originalText = element.textContent;
        }

        // Get the original text
        const originalText = element.dataset.originalText;

        // Clear the current formatting
        element.replaceChildren();

        // Check whether Sentence Focus is enabled
        if (sentenceFocusEnabled) {

            //Separate the text into individual sentences by checking for punctuation with regular expressions
            const sentences = originalText.match(/[^.!?]+[.!?]+["'’”)]*\s*|[^.!?]+$/g) || [originalText];
            sentences.forEach(function (sentence) {

                //Create a separate span for each sentence
                const sentenceSpan = document.createElement("span");
                sentenceSpan.className = "focus-sentence";

                // Apply Bionic Reading if it is enabled
                if (bionicReading) {
                    addBionicFormatting(sentenceSpan, sentence);
                } else {
                    sentenceSpan.textContent = sentence;
                }

                // Add the sentence to the paragraph
                element.appendChild(sentenceSpan);
            });

        } else {

            // Apply Bionic Reading without Sentence Focus
            if (bionicReading) {
                addBionicFormatting(element, originalText);
            } else {

                // Restore the original text
                element.textContent = originalText;
            }
        }
    });
}

function applyBionicReading() {
    renderTextFeatures();
}

//Turn Bionic Reading on and off
bionicToggle.addEventListener("click", function () {

    //Switch between enabled and disabled
    bionicReading = !bionicReading;

    //Update the button's pressed state
    bionicToggle.setAttribute("aria-pressed", String(bionicReading));

    //Refresh the extracted text
    renderTextFeatures();
});

//Turn Sentence Focus on and off
sentenceFocusToggle.addEventListener("click", function () {

    //Switch between enabled and disabled.
    sentenceFocusEnabled = !sentenceFocusEnabled;

    // Update the button's pressed state
    sentenceFocusToggle.setAttribute(
        "aria-pressed",
        String(sentenceFocusEnabled)
    );

    if (sentenceFocusEnabled) {
        // Turn off Line Focus if it is currently enabled
        if (lineFocusEnabled) {
            lineFocusEnabled = false;

            lineFocusToggle.setAttribute("aria-pressed", "false");
            displayText.classList.remove("line-focus-active");
        }
        // Add the Sentence Focus class
        displayText.classList.add("sentence-focus-active");

    } else {
        //Remove the Sentence Focus class
        displayText.classList.remove("sentence-focus-active");
    }

    // Rebuild the text with the current formatting
    renderTextFeatures();
});


// Detect when the user clicks on a sentence
displayText.addEventListener("click", function (event) {

    // Find the sentence that was clicked
    const selectedSentence = event.target.closest(".focus-sentence");

    // Make sure the selected sentence belongs to the document
    if (!selectedSentence || !displayText.contains(selectedSentence)) {
        return;
    }

    // Find the previously selected sentences
    const previousSentences = displayText.querySelectorAll(".sentence-focused");

    // Remove the previous highlights
    previousSentences.forEach(function (sentence) {
        sentence.classList.remove("sentence-focused");
    });

    // Highlight the newly selected sentence
    selectedSentence.classList.add("sentence-focused");
});

// Turn Line Focus on and off
lineFocusToggle.addEventListener("click", function () {

    // Switch between enabled and disabled
    lineFocusEnabled = !lineFocusEnabled;

    // Update the button's pressed state.
    lineFocusToggle.setAttribute("aria-pressed", String(lineFocusEnabled));

    if (lineFocusEnabled) {

        // Add the class that greys out the extracted text
        displayText.classList.add("line-focus-active");

    } else {

        // Remove the greyed-out appearance
        displayText.classList.remove("line-focus-active");

        // Remove the previous highlighted selection
        const selectedLines = displayText.querySelectorAll(".line-focused");

        selectedLines.forEach(function (element) {
            element.classList.remove("line-focused");
        });
    }
});


// Detect when the user clicks on extracted text
displayText.addEventListener("click", function (event) {

    // Find the paragraph, heading, or caption that was clicked
    const selectedLine = event.target.closest("p, h3, figcaption");

    // Make sure the selected element belongs to the document
    if (!selectedLine || !displayText.contains(selectedLine)) {
        return;
    }

    // Find the previously highlighted text
    const previousSelection = displayText.querySelectorAll(".line-focused");

    // Remove the previous highlight
    previousSelection.forEach(function (element) {
        element.classList.remove("line-focused");
    });

    // Highlight the newly selected text
    selectedLine.classList.add("line-focused");
});

// Separate extracted website text into individual lines
function renderPlainText(pureText) {

    // Remove the previous document.
    displayText.replaceChildren();

    // Separate the text using newline characters
    const textLines = pureText.split(/\r?\n/);

    // Go through each extracted line
    textLines.forEach(function (line) {

        // Ignore empty lines.
        if (line.trim() === "") {
            return;
        }

        // Create a paragraph for the extracted line.
        const paragraph = document.createElement("p");

        // Put the extracted text inside the paragraph.
        paragraph.textContent = line;

        // Add the paragraph to the reader.
        displayText.appendChild(paragraph);
    });

    // Apply any reading features that are already enabled.
    refreshReaderFeatures();
}


// Refresh the reading features after loading a document.
function refreshReaderFeatures() {

    // Apply Bionic Reading if it is enabled.
    if (bionicReading) {
        applyBionicReading();
    }

    // Keep Line Focus enabled if it is already active.
    if (lineFocusEnabled) {
        displayText.classList.add("line-focus-active");
    }
    // Refresh the sentences available to the speech reader.
    getSpeechSentences();
    currentSentenceIndex = 0;
}

// Find missing, duplicate, and unknown text IDs in the supplied blocks.
function inspectTextIds(blocks, textItemsById) {
    const seenTextIds = new Set();
    const duplicateTextIds = new Set();
    const unknownTextIds = new Set();
    const missingTextIds = [];

    // Use an empty array if blocks is not an array.
    const blockList = Array.isArray(blocks) ? blocks : [];

    for (const block of blockList) {
        //skip blocks without a text ID list
        if (!block || !Array.isArray(block.textItemIds)) {
            continue;
        }

        for (const id of block.textItemIds) {
            // Record IDs that are not strings or do not exist in the original text map.
            if (typeof id !== "string" || !textItemsById.has(id)) {
                unknownTextIds.add(id);
                continue;
            }

            //Record duplicate IDs
            if (seenTextIds.has(id)) {
                duplicateTextIds.add(id);
            }

            seenTextIds.add(id);
        }
    }

    //find any text IDs that were not returned by the AI
    for (const id of textItemsById.keys()) {
        if (!seenTextIds.has(id)) {
            missingTextIds.push(id);
        }
    }

    return {
        missingTextIds,
        duplicateTextIds: Array.from(duplicateTextIds),
        unknownTextIds: Array.from(unknownTextIds)
    };
} 

// Replace unsupported block types with "paragraph".
function normalizeBlockTypes(blocks,allowedTypes) {
    if (!Array.isArray(blocks)) {
        return [];
    }

    return blocks.map(function (block) {
        // Return missing values, non-object values, and arrays unchanged.
        if (!block || typeof block !== "object" || Array.isArray(block)) {
            return block;
        }

        return {
            ...block, // Keep all existing properties but replace the type
            type: allowedTypes.has(block.type) ? block.type : "paragraph"
        };
    });
}

// Remove unknown and repeated txt reference
function cleanTextReferences(blocks, textItemsById) {
    
        const usedTextIds = new Set();

        if (!Array.isArray(blocks)) {
            return [];
        }

    return blocks.map(function (block) {
        // Return entries without a text ID array unchanged.
        // The later block validator will reject them.
        if (!block || !Array.isArray(block.textItemIds)) {
            return block;
        }
        const cleanedIds = block.textItemIds.filter(function (id) {
            // Keep only original IDs that have not been used.
            if (
                typeof id !== "string" ||
                !textItemsById.has(id) ||
                usedTextIds.has(id)
            ) { return false; }

            usedTextIds.add(id);
            return true;
        });

        //return the block with the cleaned text ID list, but keep all other properties unchanged.
        return {
            ...block,
            textItemIds: cleanedIds
        }
    });

}

// Group missing text items by their original page
function groupMissingTextByPage(missingTextIds, textItemsById)
{
    const missingTextByPage = new Map();
    for (const id of missingTextIds) {
        //find the original text item for this ID
        const textItem = textItemsById.get(id);
        if (!textItem) {
            continue;
        }

        // Get this page's missing-item list, or create an empty list.
        const pageItems = missingTextByPage.get(textItem.page) || [];

        // Add this missing item to the list for its original page.
        pageItems.push(textItem);
        // Store the list under the original page number.
        missingTextByPage.set(textItem.page, pageItems);
    }
    return missingTextByPage;
}


// Rebuild an incomplete page as one paragraph.
// Keep the supplied block IDs, but clear their text ID lists.
function recoverPageText(pageBlocks, pageData) {
    // Build a map of the original text items for this page.
    const pageTextItemsById = new Map(
        pageData.textItems.map(function (item) {
            return [item.id, item];
        })
    );

    //compare the AI's text ID references to the original text IDs for this page
    const report = inspectTextIds(pageBlocks, pageTextItemsById);

    // Return null if any text ID is unknown on this page or appears more than once.
    if (
        report.unknownTextIds.length > 0 ||
        report.duplicateTextIds.length > 0
    ) {
        return null;
    }

    // Keep complete pages unchanged if there are no missing text items.
    if (report.missingTextIds.length === 0) {
        return pageBlocks;
    }

    // Build a set of the existing block IDs to avoid collisions with the recovered block.
    const existingBlockIds = new Set(
        pageBlocks.map(function (block) {
            return block.id;
        })
    );

    // Avoid colliding with an existing block ID.
    let recoveryId = `recovered-page-${pageData.page}`;
    while (existingBlockIds.has(recoveryId)) {
        recoveryId += "-local";
    }

    // Create one paragraph containing every original text ID on this page.
    const recoveredBlock = {
        id: recoveryId,
        type: "paragraph",
        textItemIds: Array.from(pageTextItemsById.keys()) // Extract all original text IDs for this page.
    };

    // We keep the original block IDs to avoid breaking figure references, but clear their text ID lists.
    const anchors = pageBlocks.map(function (block) {
        return {
            ...block,
            textItemIds: []
        };
    });

    return [recoveredBlock, ...anchors];
}

// Find the original pages referenced by a block.
function getBlockPages(block, textItemsById) {
    if (!block || !Array.isArray(block.textItemIds)) {
        return null;
    }

    const pages = new Set();

    for (const id of block.textItemIds) {
        const textItem = textItemsById.get(id);

        // Return null if the text ID cannot be found in the original text map.
        if (!textItem) {
            return null;
        }

        pages.add(textItem.page);
    }

    return Array.from(pages);
}

// Recover incomplete pages while preserving existing block IDs.
function recoverDocumentText(
    blocks,
    extractedPdfPages,
    textItemsById,
    missingTextByPage
) {
    // Return the original blocks if there are no missing text items.
    if (missingTextByPage.size === 0) {
        return blocks;
    }

    const usedBlockIds = new Set();
    const validPages = new Set(
        extractedPdfPages.map(function (page) {
            return page.page;
        })
    );

    const blockPageNumbers = [];
    let lastPage = 0;

    // Check for duplicate block IDs and backward PDF page order.
    for (const block of blocks) {
        // Reject missing blocks, non-string block IDs, or duplicate block IDs.
        if (!block || typeof block.id !== "string" ||
            usedBlockIds.has(block.id))
        {
            return null;
        }

        // Add this block ID to the set used to detect duplicates.
        usedBlockIds.add(block.id);

        // Find the original pages referenced by this block's text items.
        const pages = getBlockPages(block, textItemsById);

        // Return null if the block has invalid text references or spans multiple pages.
        if (pages === null || pages.length > 1) {
            return null;
        }

        // Use the block's page number; use null when textItemIds is empty.
        const pageNumber = pages.length === 1 ? pages[0] : null;

        if (pageNumber !== null) {
            if (!validPages.has(pageNumber) || pageNumber < lastPage) {
                return null;
            }

            lastPage = pageNumber;
        }

        // Store this block's page number at the same index as the block.
        blockPageNumbers.push(pageNumber);
    }

    const result = [];
    let blockIndex = 0;

    // Go through each original page in order, recovering missing text when needed.
    for (const pageData of extractedPdfPages) {
        //check if this page has any missing text items that need to be recovered
        const shouldRecover = missingTextByPage.has(pageData.page);

        if (shouldRecover) {
            // Build a text block containing the complete original page.
            const pageResult = recoverPageText([], pageData);

            if (pageResult === null || pageResult.length === 0) {
                return null;
            }

            const recoveredBlock = pageResult[0];

            // Avoid ID collisions with blocks anywhere in the document.
            while (usedBlockIds.has(recoveredBlock.id)) {
                recoveredBlock.id += "-local";
            }

            usedBlockIds.add(recoveredBlock.id);
            result.push(recoveredBlock);
        }

        // Append this page's blocks and keep empty blocks in their original order.
        while (blockIndex < blocks.length) {
            const pageNumber = blockPageNumbers[blockIndex];

            if (pageNumber !== null && pageNumber !== pageData.page) {
                break;
            }

            const block = blocks[blockIndex];

            // Clear text IDs for blocks on a rebuilt page.
            // Keep all other blocks unchanged.
            result.push(
                shouldRecover && pageNumber !== null
                    ? { ...block, textItemIds: [] }
                    : block
            );

            blockIndex++;
        }
    }

    return blockIndex === blocks.length ? result : null;
}
// Create image IDs and 0–1000 crop bounds from recorded PDF.js coordinates.
function createImageCandidates(imageCoordinates, pageNumber) {
    const candidates = [];

    // A page without recorded image coordinates has no candidates.
    if (!imageCoordinates) {
        return candidates;
    }

    // PDF.js stores each image as three corners: x0, y0, x1, y1, x2, y2.
    for (
        let index = 0;
        index + 5 < imageCoordinates.length && candidates.length < 20;
        index += 6
    ) {
        const x0 = imageCoordinates[index];
        const y0 = imageCoordinates[index + 1];
        const x1 = imageCoordinates[index + 2];
        const y1 = imageCoordinates[index + 3];
        const x2 = imageCoordinates[index + 4];
        const y2 = imageCoordinates[index + 5];

        // Calculate the missing fourth corner of the image rectangle.
        const x3 = x1 + x2 - x0;
        const y3 = y1 + y2 - y0;

        // Use all four corners to find the image's outer boundary.
        const left = Math.max(0, Math.min(1, x0, x1, x2, x3));
        const top = Math.max(0, Math.min(1, y0, y1, y2, y3));
        const right = Math.max(0, Math.min(1, Math.max(x0, x1, x2, x3)));
        const bottom = Math.max(0, Math.min(1, Math.max(y0, y1, y2, y3)));

        // Ignore coordinates that do not create a visible rectangle.
        if (left >= right || top >= bottom) {
            continue;
        }

        // Store normalized coordinates as integers from 0 to 1000.
        candidates.push({
            id: `page-${pageNumber}-image-${candidates.length}`,
            page: pageNumber,
            bbox: {
                left: Math.round(left * 1000),
                top: Math.round(top * 1000),
                right: Math.round(right * 1000),
                bottom: Math.round(bottom * 1000)
            }
        });
    }
    return candidates;
}

// Check that the image ID, insertion block ID, and caption text IDs exist.
function isValidFigure(figure, imageCandidatesById, blockIds, textItemsById) {
    return (
        figure &&
        typeof figure.imageId === "string" &&
        imageCandidatesById.has(figure.imageId) &&
        typeof figure.insertAfterBlockId === "string" &&
        blockIds.has(figure.insertAfterBlockId) &&
        Array.isArray(figure.captionTextItemIds) &&
        figure.captionTextItemIds.every(function (id) {
            return textItemsById.has(id);
        })
    );
}

// Reuse pages in pageCanvasCache; render uncached pages before cropping.
async function createFigureImage(
    pdfDocument,
    imageCandidate,
    pageCanvasCache,
    altText
) {
    // Reuse the rendered page when it contains more than one figure.
    let pageCanvas = pageCanvasCache.get(imageCandidate.page);

    if (!pageCanvas) {
        const pdfPage = await pdfDocument.getPage(imageCandidate.page);

        try {
            const viewport = pdfPage.getViewport({ scale: 1.25 });
            pageCanvas = document.createElement("canvas");
            pageCanvas.width = Math.ceil(viewport.width);
            pageCanvas.height = Math.ceil(viewport.height);

            const pageContext = pageCanvas.getContext("2d");
            if (!pageContext) {
                throw new Error("Canvas context is unavailable.");
            }

            await pdfPage.render({
                canvasContext: pageContext,
                viewport: viewport
            }).promise;

            pageCanvasCache.set(imageCandidate.page, pageCanvas);
        } finally {
            pdfPage.cleanup();
        }
    }

    // Convert the 0-1000 boundary back into canvas pixels.
    const box = imageCandidate.bbox;
    const cropLeft = Math.floor(box.left / 1000 * pageCanvas.width);
    const cropTop = Math.floor(box.top / 1000 * pageCanvas.height);
    const cropRight = Math.ceil(box.right / 1000 * pageCanvas.width);
    const cropBottom = Math.ceil(box.bottom / 1000 * pageCanvas.height);
    const cropWidth = cropRight - cropLeft;
    const cropHeight = cropBottom - cropTop;

    const cropCanvas = document.createElement("canvas");
    cropCanvas.width = cropWidth;
    cropCanvas.height = cropHeight;

    const cropContext = cropCanvas.getContext("2d");
    if (!cropContext) {
        throw new Error("Crop canvas context is unavailable.");
    }

    // Copy only the selected image area into a smaller canvas.
    cropContext.drawImage(
        pageCanvas,
        cropLeft,
        cropTop,
        cropWidth,
        cropHeight,
        0,
        0,
        cropWidth,
        cropHeight
    );

    // Create an img element using the cropped canvas as a PNG data URL.
    const image = document.createElement("img");
    image.src = cropCanvas.toDataURL("image/png");
    image.alt = typeof altText === "string"
        ? altText.slice(0, 300)
        : "Document figure";

    return image;
}

// Display an original PDF page without replacing the reading content.
showOriginalPage.addEventListener("click", async function () {
    const request = ++originalPreviewRequest;
    const pdf = originalPdf;

    if (!pdf) {
        return;
    }

    const pageNumber = originalPageNumber.valueAsNumber;

    if (
        !Number.isInteger(pageNumber) ||
        pageNumber < 1 ||
        pageNumber > pdf.numPages
    ) {
        originalPageStatus.textContent =
            `Enter a page from 1 to ${pdf.numPages}.`;
        return;
    }

    originalPageStatus.textContent = `Loading page ${pageNumber}...`;

    try {
        const image = await createFigureImage(
            pdf,
            {
                page: pageNumber,
                bbox: {
                    left: 0,
                    top: 0,
                    right: 1000,
                    bottom: 1000
                }
            },
            new Map(),
            `Original PDF page ${pageNumber}`
        );

        // Wait until the image is ready to display.
        await image.decode();

        // Ignore results superseded by another request or file.
        if (
            request !== originalPreviewRequest ||
            pdf !== originalPdf
        ) {
            return;
        }

        const figure = document.createElement("figure");
        figure.className = "document-figure";
        figure.appendChild(image);

        const caption = document.createElement("figcaption");
        caption.textContent = `Original PDF page ${pageNumber}`;
        figure.appendChild(caption);

        originalPagePreview.replaceChildren(figure);
        originalPageStatus.textContent =
            `Showing page ${pageNumber} of ${pdf.numPages}.`;
    } catch (error) {
        if (
            request !== originalPreviewRequest ||
            pdf !== originalPdf
        ) {
            return;
        }

        console.warn("Original page preview failed:", error);

        originalPageStatus.textContent =
            "The original page could not be displayed.";
    }
});

extractBtn.addEventListener('click', async () => {
    let urlValue = websiteInput.value.trim();

    //check the link first before submitting
    if (urlValue === "") {
        displayText.innerText = "Please enter a link first!";
        return;
    }

    try {
        //Fetch the webpage content
        //Fetch derived from https://www.w3schools.com/jsref/api_fetch.asp
        /*Fetch allows us to download the file of the website itself so that we can extract 
        the text from it later*/
        const response = await fetch(urlValue);
        const htmlText = await response.text();

        //Convert the text into an HTML object we can read
        const parser = new DOMParser();
        const doc = parser.parseFromString(htmlText, 'text/html');

        // Extract the text from the webpage.
        const pureText = doc.body.innerText;

        // Separate the text into individual paragraphs.
        renderPlainText(pureText);

    } catch (error) {
        displayText.innerText = "Error: Could not load the website text.";
    }
    //Try and catch derived from https://www.w3schools.com/js/js_errors_intro.asp
    /*These both are to catch any errors involving improper 
    links so that the extension does not break if something is wrong */
});


//https://github.com/mozilla/pdf.js/blob/master/docs/contents/examples/index.md
// How to navigate the PDF.js library and extract text from a PDF file.

// Read a PDF, extract text and image positions, and send the structure
// to the backend as JSON data.
pdfInput.addEventListener("change", async function () {
    const selectedPdfFile = pdfInput.files[0];
    // Validate that a file was selected.
    if (!selectedPdfFile) {
        return;
    }

    // Reset the preview when another file is selected.
    originalPdf = null;
    originalPreviewRequest++;
    originalPagePanel.hidden = true;
    originalPagePanel.open = false;
    originalPagePreview.replaceChildren();
    originalPageStatus.textContent = "";

    // Accept a PDF MIME type or a filename ending in ".pdf".
    const isPdf = selectedPdfFile.type === "application/pdf" ||selectedPdfFile.name.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
        readerStatus.textContent = "Please select a PDF file.";
        displayText.textContent = "";
        return;
    }

    readerStatus.textContent = "Opening PDF...";
    displayText.textContent = "";

    try {
        
        //https://developer.mozilla.org/en-US/docs/Web/API/Blob/arrayBuffer
        // Read the PDF as raw bytes.
        const pdfBufferPromise = selectedPdfFile.arrayBuffer();
        const rawPdfBuffer = await pdfBufferPromise;
        const pdfByteArray = new Uint8Array(rawPdfBuffer);

        const pdfLoadingTask = pdfjsLib.getDocument({data: pdfByteArray});

        //https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise
        const loadedPdf = await pdfLoadingTask.promise;

        // Enable preview only for the file that is still selected.
        if (pdfInput.files[0] === selectedPdfFile) {
            originalPdf = loadedPdf;
            originalPageNumber.max = loadedPdf.numPages;
            originalPageNumber.value = "1";
            originalPagePanel.hidden = false;
        }

        // Temporary test: 0 disables preview; use the actual PDF page number.
        const chartPreviewPage = 0;

        if (chartPreviewPage > 0) {
            if (
                !Number.isInteger(chartPreviewPage) ||
                chartPreviewPage > loadedPdf.numPages
            ) {
                throw new Error("Invalid chart preview page.");
            }

            // Preview the complete page before choosing a smaller chart region.
            const previewRegion = {
                page: chartPreviewPage,
                bbox: {
                    left: 0,
                    top: 0,
                    right: 1000,
                    bottom: 1000
                }
            };

            const previewImage = await createFigureImage(
                loadedPdf,
                previewRegion,
                new Map(),
                "Original PDF page containing the chart"
            );

            const previewFigure = document.createElement("figure");
            previewFigure.className = "document-figure";
            previewFigure.appendChild(previewImage);

            displayText.replaceChildren(previewFigure);
            documentTitle.textContent = selectedPdfFile.name;
            documentSource.textContent = `PDF page ${chartPreviewPage}`;
            documentAuthor.textContent = "";
            readerStatus.textContent = "Original page preview.";

            return;
        }

        // Store the text and image position data for every page.
        const extractedPdfPages = [];
        let totalTextItemCount = 0;

        // Extract the text and image positions from each page.
        for (let pageNumber = 1; pageNumber <= loadedPdf.numPages; pageNumber++)
        {
            readerStatus.textContent =`Extracting page ${pageNumber} of ${loadedPdf.numPages}...`;

            const pdfPage = await loadedPdf.getPage(pageNumber);

            // Create the page coordinate system used for text positions.
            const pageViewport = pdfPage.getViewport({
                scale: 1
            });

            const pageTextContent = await pdfPage.getTextContent();
            const pageTextItems = [];

            // Skip non-text and blank items.
            for (let itemIndex = 0; itemIndex < pageTextContent.items.length; itemIndex++)
            {
                const textItem = pageTextContent.items[itemIndex];

                if (!("str" in textItem) || textItem.str.trim() === "") {
                    continue;
                }

                // Convert the text origin into viewport coordinates.
                const viewportPoint = pageViewport.convertToViewportPoint(
                    textItem.transform[4],//horizontal
                    textItem.transform[5]//vertical
                );

                // Read the converted viewport x and y coordinates.
                const textPositionX = viewportPoint[0];
                const textPositionY = viewportPoint[1];

                // Store the text and its position.
                pageTextItems.push({
                    id: `page-${pageNumber}-text-${itemIndex}`,
                    page: pageNumber,
                    text: textItem.str,
                    x: Math.round(textPositionX),
                    y: Math.round(textPositionY),
                    width: Math.round(textItem.width),
                    height: Math.round(textItem.height)
                });
            }

            // Render to a hidden canvas so PDF.js can record image positions.
            const imageCanvas = document.createElement("canvas");
            imageCanvas.width = Math.ceil(pageViewport.width);
            imageCanvas.height = Math.ceil(pageViewport.height);

            const imageContext = imageCanvas.getContext("2d");
            if (!imageContext) {
                throw new Error("Canvas context is unavailable.");
            }

            // Use PDF.js render() to draw the page and record image positions.
            const imageRenderTask = pdfPage.render({
                canvasContext: imageContext,
                viewport: pageViewport,
                recordImages: true
            });

            await imageRenderTask.promise;

            // Read the recorded image coordinates from the page after rendering.
            const pageImageCandidates = createImageCandidates(
                pdfPage.imageCoordinates,
                pageNumber
            );
            
            totalTextItemCount += pageTextItems.length;

            // Store the completed page data
            extractedPdfPages.push({
                page: pageNumber,
                width: Math.round(pageViewport.width),
                height: Math.round(pageViewport.height),
                textItems: pageTextItems,
                // AI can select these IDs but cannot change their positions
                imageCandidates: pageImageCandidates
            });

            pdfPage.cleanup();
        }
        readerStatus.textContent = "Analyzing PDF layout...";

        // Stop if PDF.js could not find any extractable text.
        if (totalTextItemCount === 0) {
            readerStatus.textContent =
                `Found 0 text items in ${loadedPdf.numPages} pages. ` +
                "This PDF may contain only images and no extractable text.";

            documentSource.textContent =
                `Local PDF - ${loadedPdf.numPages} pages`;

            documentTitle.textContent = selectedPdfFile.name;
            displayText.textContent =
                "You've selected a file with purely images. Please try a PDF with selectable text";

            return;
        }

        // Prepare the PDF and extracted structure to be sent later
        const pdfFormData = new FormData();
        pdfFormData.append("pdf", selectedPdfFile);
        pdfFormData.append(
            "pdfStructure",
            JSON.stringify(extractedPdfPages)
        );

        // Send both parts to the backend
        const serverResponse = await fetch(
            "http://localhost:3000/analyze-pdf",
            {
                method: "POST",
                body: pdfFormData
            }
        );

        const serverResult = await serverResponse.json();

        if (!serverResponse.ok) {
            throw new Error(serverResult.error);
        }

        console.log("Backend response:", serverResult);

        const textItemsById = new Map();
        const imageCandidatesById = new Map();

        for (const page of extractedPdfPages) {

            // Connect each text ID to its original text item.
            for (const textItem of page.textItems) {
                textItemsById.set(textItem.id, textItem);
            }

            // Connect each image ID to its position.
            for (const candidate of page.imageCandidates) {
                imageCandidatesById.set(candidate.id, candidate);
            }
        
        }

        // Validate semantic blocks returned by AI.
        const allowedBlockTypes = new Set([
            "title",
            "subtitle",
            "heading",
            "paragraph",
            "caption",
            "footer"
        ]);

        // Replace unsupported block types before validating the blocks.
        const normalizedBlocks = normalizeBlockTypes(
            serverResult.analysis.blocks,
            allowedBlockTypes
        );

        // Record ID problems before cleaning.
        console.log(
            "AI text ID report:",
            inspectTextIds(normalizedBlocks, textItemsById)
        );

        // Remove unknown and duplicate text references.
        const cleanedBlocks = cleanTextReferences(
            normalizedBlocks,
            textItemsById
        );

        // Locate omissions after cleanup.
        const remainingIdReport = inspectTextIds(
            cleanedBlocks,
            textItemsById
        );

        const missingTextByPage = groupMissingTextByPage(
            remainingIdReport.missingTextIds,
            textItemsById
        );

        console.log("Missing text by page:", missingTextByPage);

        // Attempt page-local recovery.
        const recoveredBlocks = recoverDocumentText(
            cleanedBlocks,
            extractedPdfPages,
            textItemsById,
            missingTextByPage
        );

        if (recoveredBlocks === null) {
            console.warn(
                "Page recovery unavailable. Keeping existing validation and fallback."
            );
        }

        // Validate recovered blocks, or use the cleaned input if recovery failed.
        const aiBlocks = recoveredBlocks !== null ? recoveredBlocks: cleanedBlocks;
        const seenBlockIds = new Set();
        const orderedTextIds = [];
        let blocksAreValid = Array.isArray(aiBlocks) && aiBlocks.length > 0;

    // Check the type and IDs of every block returned by AI.
    // Reject AI blocks with missing data, duplicate IDs, invalid types,
    // or missing text item lists.
        if (blocksAreValid) {
            for (const block of aiBlocks) {
                // Keep empty blocks as possible figure anchors.
                if (!block || typeof block.id !== "string" ||
                    seenBlockIds.has(block.id) ||
                    !allowedBlockTypes.has(block.type) ||
                    !Array.isArray(block.textItemIds)
                ) {
                    blocksAreValid = false;
                    break;
                }

                seenBlockIds.add(block.id);
                orderedTextIds.push(...block.textItemIds);
            }
        }

        // Every extracted text item must appear once and only once.
        // TODO: Merge text fragments before AI analysis to reduce ID-list size.
        const uniqueTextIds = new Set(orderedTextIds);
        blocksAreValid = blocksAreValid &&
            orderedTextIds.length === textItemsById.size &&
            uniqueTextIds.size === orderedTextIds.length &&
            orderedTextIds.every(function (id) {
                return typeof id === "string" && textItemsById.has(id);
            });

        // If block validation fails, put all original text IDs in one paragraph.
        const safeBlocks = blocksAreValid
            ? aiBlocks
            : [{
                id: "fallback-content",
                type: "paragraph",
                textItemIds: Array.from(textItemsById.keys())
            }];

        if (!blocksAreValid) {
            console.warn("Invalid AI blocks. Using PDF.js order.");
        }

        const blockIds = new Set(safeBlocks.map(function (block) {
            return block.id;
        }));

        // Validate selected figures and their insertion blocks.
        const aiFigures = Array.isArray(serverResult.analysis.figures)
            ? serverResult.analysis.figures.slice(0, 10)
            : [];
        const seenImageIds = new Set();

        // Remove invalid and duplicate image selections.
        const safeFigures = aiFigures.filter(function (figure) {
            const valid = isValidFigure(
                figure,
                imageCandidatesById,
                blockIds,
                textItemsById
            ) && !seenImageIds.has(figure.imageId);

            if (valid) {
                seenImageIds.add(figure.imageId);
            }
            return valid;
        });

        if (safeFigures.length !== aiFigures.length) {
            console.warn("One or more invalid figures were ignored.");
        }

        const figuresByBlockId = new Map();
        const captionIdSet = new Set();

        // Group figures by where they should appear in the reading order.
        for (const figure of safeFigures) {
            const figures = figuresByBlockId.get(figure.insertAfterBlockId) || [];
            figures.push(figure);
            figuresByBlockId.set(figure.insertAfterBlockId, figures);

            for (const captionId of figure.captionTextItemIds) {
                captionIdSet.add(captionId);
            }
        }

        // Join a block's text while leaving its figure caption separate.
        const getText = function (ids) {
            return ids
                .filter(function (id) {
                    return !captionIdSet.has(id);
                })
                .map(function (id) {
                    return textItemsById.get(id).text;
                })
                .join(" ")
                .trim();
        };

        const titleBlock = safeBlocks.find(function (block) {
            return block.type === "title";
        });
        const titleFromBlock = titleBlock
            ? titleBlock.textItemIds.map(function (id) {
                return textItemsById.get(id).text;
            }).join(" ")
            : "";
        // Prefer the AI title, then the title block, then the file name.
        const resolvedDocumentTitle =
            typeof serverResult.analysis.title === "string" &&
            serverResult.analysis.title.trim() !== ""
                ? serverResult.analysis.title.trim()
                : titleFromBlock || selectedPdfFile.name;

        displayText.replaceChildren();
        const pageCanvasCache = new Map();

        // Create body elements for nonempty blocks, excluding titles and footers.
        for (const block of safeBlocks) {
            const blockText = getText(block.textItemIds);
            // Choose the HTML element and class that match the block type.
            if (
                blockText !== "" &&
                block.type !== "title" &&
                block.type !== "footer"
            ) {
                const elementName = block.type === "heading" ? "h3" : "p";
                const blockElement = document.createElement(elementName);
                blockElement.textContent = blockText;
                blockElement.dataset.blockId = block.id;

                if (block.type === "subtitle") {
                    blockElement.className = "document-subtitle";
                } else if (block.type === "caption") {
                    blockElement.className = "document-caption";
                }

                displayText.appendChild(blockElement);
            }

            // Insert selected figures immediately after their related block.
            // Find figures that AI assigned to the current text block.
            const figuresAfterBlock = figuresByBlockId.get(block.id) || [];
            // Insert each assigned figure in order.
            for (const figure of figuresAfterBlock) {
                // Rebuild the caption from its original text IDs.
                const captionText = figure.captionTextItemIds
                    .map(function (id) {
                        return textItemsById.get(id).text;
                    })
                    .join(" ")
                    .trim();

                try {
                    // Use the selected image ID to get its page and crop bounds.
                    const imageCandidate = imageCandidatesById.get(figure.imageId);
                    const figureElement = document.createElement("figure");
                    figureElement.className = "document-figure";

                    // Render the page and crop the selected image.
                    const image = await createFigureImage(
                        loadedPdf,
                        imageCandidate,
                        pageCanvasCache,
                        figure.alt
                    );
                    figureElement.appendChild(image);

                    // Add the caption only when text exists.
                    if (captionText !== "") {
                        const captionElement = document.createElement("figcaption");
                        captionElement.textContent = captionText;
                        figureElement.appendChild(captionElement);
                    }

                    displayText.appendChild(figureElement);
                } catch (error) {
                    console.warn("Figure could not be rendered:", error);

                    // Keep the caption visible even if the image fails.
                    if (captionText !== "") {
                        const fallbackCaption = document.createElement("p");
                        fallbackCaption.className = "document-caption";
                        fallbackCaption.textContent = captionText;
                        displayText.appendChild(fallbackCaption);
                    }
                }
            }
        }

        // Apply the enabled reading features to the newly extracted PDF.
        refreshReaderFeatures();
        // Update the UI with the PDF metadata and extracted text.
        documentSource.textContent =`Local PDF - ${loadedPdf.numPages} pages`;
        documentTitle.textContent = resolvedDocumentTitle;
        // Author metadata is not processed yet.
        documentAuthor.textContent = "";

        // Show and log the extraction result.
        readerStatus.textContent =
            `Rendered ${safeBlocks.length} content blocks and ` +
            `${safeFigures.length} figures.`;

        console.log("Extracted page count:", extractedPdfPages.length);
        console.log("First page text items:", extractedPdfPages[0].textItems);

        
    } catch (error) {
        console.error("PDF opening failed:", error);

        readerStatus.textContent = "The PDF could not be opened.";
        displayText.textContent = "";
    }
});

//themeToggle from project 0
document.addEventListener("DOMContentLoaded", function() { /*Function for changing the theme with the button*/
    const themeToggleBtn = document.getElementById("themeToggle");

    //https://www.w3schools.com/js/js_htmldom_eventlistener.asp
    //Source of understanding event listeners for the changing from day to night theme for the switch theme requirement
    themeToggleBtn.addEventListener("click", function() {
        const isDark = document.body.classList.contains("light-theme");

        document.body.classList.toggle("light-theme", !isDark);
        document.body.classList.toggle("dark-theme", isDark);

        themeToggleBtn.setAttribute("aria-pressed", String(isDark));
        themeToggleBtn.textContent = isDark ? "Day Mode" : "Night Mode";
        //https://www.w3schools.com/jsref/prop_element_classlist.asp
        //Source of understanding class lists and tinkering with them
    });
});

// Create the top and bottom Reading Mask overlays.
const topMask = document.createElement("div");
const bottomMask = document.createElement("div");

// Give both elements the Reading Mask CSS class.
topMask.className = "reading-mask-overlay";
bottomMask.className = "reading-mask-overlay";

// Add the overlays to the webpage.
document.body.appendChild(topMask);
document.body.appendChild(bottomMask);

// Position the Reading Mask around the line being hovered over.
function updateReadingMask(event) {

    // Do nothing if Reading Mask is disabled.
    //THIS MUST BE HERE OR ELSE THE READING MASK WILL BE ON ALL THE TIME
    if (!readingMaskEnabled) {
        return;
    }

    // Find the paragraph, heading, or caption being hovered over.
    const hoveredElement = event.target.closest("p, h3, figcaption");

    // Make sure the element belongs to the extracted document.
    if (!hoveredElement || !displayText.contains(hoveredElement)) {
        hideReadingMask();
        return;
    }

    // Create a range containing the text inside the element.
    const textRange = document.createRange();
    textRange.selectNodeContents(hoveredElement);

    // Get the positions of the individual rendered text lines.
    const textLines = Array.from(textRange.getClientRects());

    // Find the visual line underneath the mouse.
    const selectedLine = textLines.find(function (line) {

        return (
            event.clientY >= line.top &&
            event.clientY <= line.bottom
        );
    });

    // Hide the mask if no line was found.
    if (!selectedLine) {
        hideReadingMask();
        return;
    }

    // Get the boundaries of the extracted document.
    const documentBounds = displayText.getBoundingClientRect();

    // Make sure the selected line is inside the document.
    const lineTop = Math.max(selectedLine.top, documentBounds.top);
    const lineBottom = Math.min(selectedLine.bottom, documentBounds.bottom);

    if (lineTop >= lineBottom) {
        hideReadingMask();
        return;
    }

    // Position the top overlay above the selected line.
    topMask.style.left = documentBounds.left + "px";
    topMask.style.width = documentBounds.width + "px";
    topMask.style.top = documentBounds.top + "px";
    topMask.style.height = (lineTop - documentBounds.top) + "px";

    // Position the bottom overlay below the selected line.
    bottomMask.style.left = documentBounds.left + "px";
    bottomMask.style.width = documentBounds.width + "px";
    bottomMask.style.top = lineBottom + "px";
    bottomMask.style.height = (documentBounds.bottom - lineBottom) + "px";

    // Display both overlays.
    topMask.style.display = "block";
    bottomMask.style.display = "block";
}

// Hide both Reading Mask overlays.
function hideReadingMask() {
    topMask.style.display = null;
    bottomMask.style.display = null;
}

// Turn Reading Mask on and off.
readingMaskToggle.addEventListener("click", function () {

    // Switch between enabled and disabled.
    readingMaskEnabled = !readingMaskEnabled;

    // Update the button's pressed state.
    readingMaskToggle.setAttribute(
        "aria-pressed",
        String(readingMaskEnabled)
    );

    if (!readingMaskEnabled) {
        // Hide the overlays when Reading Mask is disabled.
        hideReadingMask();
    }
});

// Detect when the mouse moves over extracted text.
displayText.addEventListener("mousemove", function (event) {
    updateReadingMask(event);
});

// Hide the mask when the mouse leaves the document.
displayText.addEventListener("mouseleave", function () {
    hideReadingMask();
});

// Hide the mask when the document scrolls.
window.addEventListener("scroll", function () {
    hideReadingMask();
});
