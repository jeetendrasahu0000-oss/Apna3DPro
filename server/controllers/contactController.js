import Contact from '../models/Contact.js';

// CUSTOMER: Submit contact message
export const createContact = async (req, res) => {
  try {
    const { name, phone, subject, message } = req.body;

    if (!name || !phone || !subject || !message) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required.',
      });
    }

    if (!/^[0-9+\-\s()]{7,15}$/.test(phone.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid phone number.',
      });
    }

    const contact = await Contact.create({
      name: name.trim(),
      phone: phone.trim(),
      subject: subject.trim(),
      message: message.trim(),
    });

    return res.status(201).json({
      success: true,
      message: 'Your message has been sent successfully.',
      data: {
        id: contact._id,
      },
    });
  } catch (error) {
    console.error('Contact Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to send your message.',
    });
  }
};


// ADMIN: Get all contact messages
export const getContacts = async (req, res) => {
  try {
    const contacts = await Contact.find()
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: contacts.length,
      data: contacts,
    });
  } catch (error) {
    console.error('Get Contacts Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to fetch contact messages.',
    });
  }
};


// ADMIN: Update message status
export const updateContactStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!['new', 'read', 'replied'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status.',
      });
    }

    const contact = await Contact.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true, runValidators: true }
    );

    if (!contact) {
      return res.status(404).json({
        success: false,
        message: 'Contact message not found.',
      });
    }

    return res.status(200).json({
      success: true,
      data: contact,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to update message.',
    });
  }
};


// ADMIN: Delete message
export const deleteContact = async (req, res) => {
  try {
    const contact = await Contact.findByIdAndDelete(
      req.params.id
    );

    if (!contact) {
      return res.status(404).json({
        success: false,
        message: 'Contact message not found.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Contact message deleted.',
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Unable to delete message.',
    });
  }
};