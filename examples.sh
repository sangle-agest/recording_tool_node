#!/bin/bash

echo "🎯 Selenium Recorder - Usage Examples"
echo "====================================="
echo ""

echo "1. Basic Recording:"
echo "   npm start record"
echo ""

echo "2. Record with specific URL:"
echo "   npm start record --url https://example.com"
echo ""

echo "3. Record with custom output file:"
echo "   npm start record --output my-test.json"
echo ""

echo "4. Record in headless mode:"
echo "   npm start record --headless"
echo ""

echo "5. Test with local HTML file:"
echo "   npm start record --url file://$(pwd)/test-page.html"
echo ""

echo "6. View component test:"
echo "   node test.js"
echo ""

echo "7. Run XPath generation demo:"
echo "   node demo.js"
echo ""

echo "📝 Tips:"
echo "   - Use Ctrl+C to stop recording and save output"
echo "   - Higher XPath scores (70+) are more reliable"
echo "   - Dynamic templates with %s can be reused across tests"
echo "   - The tool works best with modern web applications"
echo ""

echo "🔧 Troubleshooting:"
echo "   - Install Chrome/Chromium if browser launch fails"
echo "   - Use --headless for servers without display"
echo "   - Check generated recording.json for captured steps"
echo ""