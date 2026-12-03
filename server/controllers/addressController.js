import Address from '../models/Address.js';

// ---------------------------------------------
// GET ALL CUSTOMER ADDRESSES
// ---------------------------------------------

export const getAddresses = async (req, res) => {
  try {
    const addresses = await Address.find({
      user: req.user._id,
      isActive: true,
    }).sort({
      isDefault: -1,
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      count: addresses.length,
      addresses,
    });
  } catch (error) {
    console.error('Get Addresses Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to fetch addresses.',
    });
  }
};

// ---------------------------------------------
// ADD NEW ADDRESS
// ---------------------------------------------

export const addAddress = async (req, res) => {
  try {
    const {
      label,
      fullName,
      phone,
      email,
      line1,
      line2,
      landmark,
      city,
      district,
      state,
      pincode,
      country,
      isDefault,
    } = req.body;

    if (
      !fullName ||
      !phone ||
      !line1 ||
      !city ||
      !state ||
      !pincode
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please fill all required address fields.',
      });
    }

    const existingCount = await Address.countDocuments({
      user: req.user._id,
      isActive: true,
    });

    const makeDefault =
      isDefault === true || existingCount === 0;

    if (makeDefault) {
      await Address.updateMany(
        {
          user: req.user._id,
          isDefault: true,
        },
        {
          $set: { isDefault: false },
        }
      );
    }

    const address = await Address.create({
      user: req.user._id,
      label: label || 'Home',
      fullName,
      phone,
      email,
      line1,
      line2,
      landmark,
      city,
      district,
      state,
      pincode,
      country: country || 'India',
      isDefault: makeDefault,
    });

    return res.status(201).json({
      success: true,
      message: 'Address saved successfully.',
      address,
    });
  } catch (error) {
    console.error('Add Address Error:', error);

    return res.status(400).json({
      success: false,
      message: error.message || 'Unable to save address.',
    });
  }
};

// ---------------------------------------------
// UPDATE ADDRESS
// ---------------------------------------------

export const updateAddress = async (req, res) => {
  try {
    const address = await Address.findOne({
      _id: req.params.id,
      user: req.user._id,
      isActive: true,
    });

    if (!address) {
      return res.status(404).json({
        success: false,
        message: 'Address not found.',
      });
    }

    const allowedFields = [
      'label',
      'fullName',
      'phone',
      'email',
      'line1',
      'line2',
      'landmark',
      'city',
      'district',
      'state',
      'pincode',
      'country',
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        address[field] = req.body[field];
      }
    });

    if (req.body.isDefault === true) {
      await Address.updateMany(
        {
          user: req.user._id,
          _id: { $ne: address._id },
          isDefault: true,
        },
        {
          $set: { isDefault: false },
        }
      );

      address.isDefault = true;
    }

    await address.save();

    return res.status(200).json({
      success: true,
      message: 'Address updated successfully.',
      address,
    });
  } catch (error) {
    console.error('Update Address Error:', error);

    return res.status(400).json({
      success: false,
      message: error.message || 'Unable to update address.',
    });
  }
};

// ---------------------------------------------
// SET DEFAULT ADDRESS
// ---------------------------------------------

export const setDefaultAddress = async (req, res) => {
  try {
    const address = await Address.findOne({
      _id: req.params.id,
      user: req.user._id,
      isActive: true,
    });

    if (!address) {
      return res.status(404).json({
        success: false,
        message: 'Address not found.',
      });
    }

    await Address.updateMany(
      {
        user: req.user._id,
        isDefault: true,
      },
      {
        $set: { isDefault: false },
      }
    );

    address.isDefault = true;

    await address.save();

    return res.status(200).json({
      success: true,
      message: 'Default address updated successfully.',
      address,
    });
  } catch (error) {
    console.error('Set Default Address Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to set default address.',
    });
  }
};

// ---------------------------------------------
// DELETE ADDRESS (SOFT DELETE)
// ---------------------------------------------

export const deleteAddress = async (req, res) => {
  try {
    const address = await Address.findOne({
      _id: req.params.id,
      user: req.user._id,
      isActive: true,
    });

    if (!address) {
      return res.status(404).json({
        success: false,
        message: 'Address not found.',
      });
    }

    const wasDefault = address.isDefault;

    address.isActive = false;
    address.isDefault = false;

    await address.save();

    // If default address is deleted, select another address.
    if (wasDefault) {
      const nextAddress = await Address.findOne({
        user: req.user._id,
        isActive: true,
      }).sort({ createdAt: -1 });

      if (nextAddress) {
        nextAddress.isDefault = true;
        await nextAddress.save();
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Address deleted successfully.',
    });
  } catch (error) {
    console.error('Delete Address Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Unable to delete address.',
    });
  }
};