/** The event the Meet the developer card listens for */
export const OPEN_DEVELOPER_CARD = 'open-developer-card'

/** Open the Meet the developer card from anywhere */
export const openDeveloperCard = () => window.dispatchEvent(new Event(OPEN_DEVELOPER_CARD))
